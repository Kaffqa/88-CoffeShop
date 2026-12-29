import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Download, Plus } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import {
  addDaysISO,
  formatDateTimeID,
  formatQty,
  formatRupiah,
  getTodayWIB,
  hashPasswordSHA256,
} from '../../lib/format';
import { exportLaporanExcel, type ExportDataset } from '../../lib/exportExcel';
import { exportLaporanPdf } from '../../lib/exportPdf';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { DatePicker } from '../../components/ui/DatePicker';
import type { ToastState } from '../../components/ui/ToastUndo';

interface WasteItem {
  _id: string;
  batchCode: string;
  ingredientName: string;
  baseUnit: string;
  qty: number;
  lossValue: number;
  reasonCategory: string;
  notes?: string;
  reporterName: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: number;
}

interface IngredientStock {
  _id: string;
  name: string;
  baseUnit: string;
  totalActiveQty: number;
}

interface StaffAccount {
  _id: string;
  name: string;
  username: string;
  isActive: boolean;
  lastLoginAt?: number;
}

export function SupervisorAuditPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState<'waste' | 'opname' | 'akun'>('waste');
  const [toast, setToast] = useState<ToastState | null>(null);

  const wasteLogs = useQuery(api.waste.listWasteLogs, { token }) as WasteItem[] | undefined;
  const ingredients = useQuery(api.ingredients.listIngredients, { token }) as
    | IngredientStock[]
    | undefined;
  const opnameHistory = useQuery(api.opname.listOpnameHistory, { token });
  const staff = useQuery(api.auth.listBaristaAccounts, { token }) as StaffAccount[] | undefined;
  const exportData = useQuery(api.reports.getExportDataset, {
    token,
    startDate: addDaysISO(getTodayWIB(), -30),
    endDate: getTodayWIB(),
  }) as ExportDataset | undefined;

  const verifyWaste = useMutation(api.waste.verifyWaste);
  const confirmOpname = useMutation(api.opname.confirmOpnameAdjustment);
  const createBarista = useMutation(api.auth.createBarista);
  const toggleActive = useMutation(api.auth.toggleAccountActive);
  const resetPassword = useMutation(api.auth.resetPassword);

  // Reject waste modal
  const [rejectTarget, setRejectTarget] = useState<WasteItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Stock opname modal
  const [opnameTarget, setOpnameTarget] = useState<IngredientStock | null>(null);
  const [physicalQty, setPhysicalQty] = useState('');
  const [opnameNotes, setOpnameNotes] = useState('');
  const [newBatchExpiry, setNewBatchExpiry] = useState(addDaysISO(getTodayWIB(), 14));

  // Add staff modal
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffForm, setStaffForm] = useState({ name: '', username: '', pin: '1234' });

  const handleApproveWaste = async (item: WasteItem) => {
    try {
      await verifyWaste({ token, wasteLogId: item._id as never, decision: 'approve' });
      setToast({ id: Date.now(), message: `Waste ${item.batchCode} disetujui.` });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyetujui waste.',
      });
    }
  };

  const handleRejectWasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setToast({ id: Date.now(), tone: 'error', message: 'Alasan penolakan wajib diisi.' });
      return;
    }
    try {
      await verifyWaste({
        token,
        wasteLogId: rejectTarget._id as never,
        decision: 'reject',
        rejectionReason: rejectReason.trim(),
      });
      setRejectTarget(null);
      setRejectReason('');
      setToast({
        id: Date.now(),
        message: 'Laporan waste ditolak dan stok otomatis dikembalikan (auto-rollback).',
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal menolak waste.',
      });
    }
  };

  const handleConfirmOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opnameTarget) return;
    const diff = Number(physicalQty) - opnameTarget.totalActiveQty;
    try {
      await confirmOpname({
        token,
        ingredientId: opnameTarget._id as never,
        physicalQty: Number(physicalQty),
        notes: opnameNotes,
        newBatchExpiryDate: diff > 0 ? newBatchExpiry : undefined,
      });
      setOpnameTarget(null);
      setOpnameNotes('');
      setToast({
        id: Date.now(),
        message: 'Koreksi Stock Opname berhasil dikonfirmasi (opname_adjustment).',
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan opname.',
      });
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const passwordHash = await hashPasswordSHA256(staffForm.pin);
      await createBarista({
        token,
        name: staffForm.name,
        username: staffForm.username,
        passwordHash,
      });
      setShowAddStaff(false);
      setStaffForm({ name: '', username: '', pin: '1234' });
      setToast({ id: Date.now(), message: 'Akun Barista baru berhasil dibuat.' });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal membuat akun.',
      });
    }
  };

  const opnameDiff = opnameTarget ? Number(physicalQty || 0) - opnameTarget.totalActiveQty : 0;

  return (
    <AppShell
      title="Audit & Akun"
      subtitle="Verifikasi food waste, Stock Opname ringan, dan manajemen akun Barista"
      toast={toast}
      onDismissToast={() => setToast(null)}
      headerRight={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={!exportData}
            onClick={() =>
              exportData &&
              exportLaporanExcel(exportData, addDaysISO(getTodayWIB(), -30), getTodayWIB())
            }
          >
            <Download className="w-4 h-4" />
            Excel
          </Button>
          <Button
            variant="coffee"
            size="sm"
            disabled={!exportData}
            onClick={() =>
              exportData &&
              exportLaporanPdf(exportData, addDaysISO(getTodayWIB(), -30), getTodayWIB())
            }
          >
            <Download className="w-4 h-4" />
            PDF
          </Button>
        </div>
      }
    >
      <div className="inline-flex flex-wrap bg-white border border-[#E8DDD0] rounded-[4px] p-1 mb-5">
        {(
          [
            { key: 'waste', label: 'Verifikasi Waste' },
            { key: 'opname', label: 'Stock Opname' },
            { key: 'akun', label: 'Akun Staf' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={[
              'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer transition-colors',
              tab === t.key ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50]',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'waste' &&
        (wasteLogs === undefined ? (
          <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
            Memuat laporan food waste...
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                      <th className="py-3.5 px-4 font-medium">Bahan &amp; Batch</th>
                      <th className="py-3.5 px-4 font-medium">Waktu</th>
                      <th className="py-3.5 px-4 font-medium">Jumlah</th>
                      <th className="py-3.5 px-4 font-medium">Kategori</th>
                      <th className="py-3.5 px-4 font-medium text-right">Kerugian</th>
                      <th className="py-3.5 px-4 font-medium">Pelapor</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DDD0] text-sm">
                    {wasteLogs.map((w) => (
                      <tr key={w._id} className="hover:bg-[#FAF6F0]/60">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#2B1D14]">{w.ingredientName}</p>
                          <p className="text-xs text-[#6E5D50] tabular-nums">{w.batchCode}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6E5D50] whitespace-nowrap">
                          {formatDateTimeID(w.createdAt)}
                        </td>
                        <td className="py-3 px-4 tabular-nums font-medium">
                          {formatQty(w.qty, w.baseUnit)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="capitalize text-xs font-semibold">{w.reasonCategory}</p>
                          {w.notes && <p className="text-xs text-[#6E5D50]">{w.notes}</p>}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold text-[#B3261E]">
                          {formatRupiah(w.lossValue)}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6E5D50]">{w.reporterName}</td>
                        <td className="py-3 px-4">
                          <span
                            className={[
                              'text-xs font-semibold whitespace-nowrap',
                              w.status === 'approved'
                                ? 'text-[#2E7D32]'
                                : w.status === 'rejected'
                                ? 'text-[#B3261E]'
                                : 'text-[#96591F]',
                            ].join(' ')}
                          >
                            {w.status === 'approved'
                              ? 'Diterima'
                              : w.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {w.status === 'pending' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => {
                                  setRejectTarget(w);
                                  setRejectReason('');
                                }}
                              >
                                Tolak
                              </Button>
                              <Button size="sm" onClick={() => handleApproveWaste(w)}>
                                Terima
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#6E5D50]">
                              {w.rejectionReason ? `(${w.rejectionReason})` : 'Selesai'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="md:hidden space-y-3">
              {wasteLogs.map((w) => (
                <article
                  key={w._id}
                  className="bg-white border border-[#E8DDD0] rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-[#2B1D14]">{w.ingredientName}</h3>
                      <p className="text-xs text-[#6E5D50] tabular-nums">
                        {w.batchCode} · {w.reporterName} · {formatDateTimeID(w.createdAt)}
                      </p>
                    </div>
                    <span
                      className={[
                        'text-xs font-semibold whitespace-nowrap',
                        w.status === 'approved'
                          ? 'text-[#2E7D32]'
                          : w.status === 'rejected'
                          ? 'text-[#B3261E]'
                          : 'text-[#96591F]',
                      ].join(' ')}
                    >
                      {w.status === 'approved'
                        ? 'Diterima'
                        : w.status === 'rejected'
                        ? 'Ditolak'
                        : 'Menunggu'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E8DDD0] tabular-nums">
                    <span className="capitalize text-[#6E5D50]">
                      {w.reasonCategory} · {formatQty(w.qty, w.baseUnit)}
                    </span>
                    <span className="font-bold text-[#B3261E]">{formatRupiah(w.lossValue)}</span>
                  </div>
                  {w.notes && <p className="text-xs text-[#6E5D50]">{w.notes}</p>}
                  {w.status === 'pending' ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        className="flex-1"
                        onClick={() => {
                          setRejectTarget(w);
                          setRejectReason('');
                        }}
                      >
                        Tolak
                      </Button>
                      <Button size="sm" className="flex-1" onClick={() => handleApproveWaste(w)}>
                        Terima
                      </Button>
                    </div>
                  ) : (
                    w.rejectionReason && (
                      <p className="text-xs text-[#B3261E]">Alasan: {w.rejectionReason}</p>
                    )
                  )}
                </article>
              ))}
            </div>
          </>
        ))}

      {tab === 'opname' && (
        <div className="space-y-5">
          <Card headerTitle="Cek Fisik Bahan (Wajib Konfirmasi Sebelum Koreksi)">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                    <th className="py-3 px-4 font-medium">Bahan</th>
                    <th className="py-3 px-4 font-medium text-right">Stok Sistem</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDD0] text-sm">
                  {(ingredients ?? []).map((ing) => (
                    <tr key={ing._id} className="hover:bg-[#FAF6F0]/60">
                      <td className="py-3 px-4 font-semibold text-[#2B1D14]">{ing.name}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatQty(ing.totalActiveQty, ing.baseUnit)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setOpnameTarget(ing);
                            setPhysicalQty(String(ing.totalActiveQty));
                            setOpnameNotes('');
                          }}
                        >
                          Input Fisik
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card headerTitle="Riwayat Koreksi Stock Opname">
            <div className="space-y-2 text-sm">
              {((opnameHistory ?? []) as Array<{
                _id: string;
                ingredientName: string;
                baseUnit: string;
                systemQty: number;
                physicalQty: number;
                differenceQty: number;
                differenceValue: number;
                notes: string;
                createdAt: number;
              }>).length === 0 ? (
                <p className="text-sm text-[#6E5D50]">Belum ada riwayat penyesuaian opname.</p>
              ) : (
                (opnameHistory as Array<{
                  _id: string;
                  ingredientName: string;
                  baseUnit: string;
                  systemQty: number;
                  physicalQty: number;
                  differenceQty: number;
                  differenceValue: number;
                  notes: string;
                  createdAt: number;
                }>).map((o) => (
                  <div
                    key={o._id}
                    className="p-3 rounded-xl border border-[#E8DDD0] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#2B1D14]">{o.ingredientName}</p>
                      <p className="text-xs text-[#6E5D50]">
                        {formatDateTimeID(o.createdAt)} · {o.notes}
                      </p>
                    </div>
                    <Badge tone={o.differenceQty < 0 ? 'critical' : o.differenceQty > 0 ? 'warning' : 'safe'}>
                      {o.differenceQty > 0 ? '+' : ''}
                      {formatQty(o.differenceQty, o.baseUnit)} ({formatRupiah(o.differenceValue)})
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === 'akun' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setShowAddStaff(true)}>
              <Plus className="w-4 h-4" />
              Tambah Akun Barista
            </Button>
          </div>
          {staff === undefined ? (
            <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
              Memuat daftar akun Barista...
            </div>
          ) : (
            <>
              <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                        <th className="py-3.5 px-4 font-medium">Nama</th>
                        <th className="py-3.5 px-4 font-medium">Username</th>
                        <th className="py-3.5 px-4 font-medium">Status</th>
                        <th className="py-3.5 px-4 font-medium">Login Terakhir</th>
                        <th className="py-3.5 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DDD0] text-sm">
                      {staff.map((s) => (
                        <tr key={s._id} className="hover:bg-[#FAF6F0]/60">
                          <td className="py-3 px-4 font-semibold text-[#2B1D14]">{s.name}</td>
                          <td className="py-3 px-4 text-[#6E5D50]">{s.username}</td>
                          <td className="py-3 px-4">
                            <span
                              className={[
                                'text-xs font-semibold',
                                s.isActive ? 'text-[#2E7D32]' : 'text-[#6E5D50]',
                              ].join(' ')}
                            >
                              {s.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#6E5D50]">
                            {s.lastLoginAt ? formatDateTimeID(s.lastLoginAt) : 'Belum pernah'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={async () => {
                                  const newHash = await hashPasswordSHA256('1234');
                                  await resetPassword({
                                    token,
                                    userId: s._id as never,
                                    newPasswordHash: newHash,
                                  });
                                  setToast({
                                    id: Date.now(),
                                    message: `Sandi ${s.username} direset ke 1234.`,
                                  });
                                }}
                              >
                                Reset Sandi
                              </Button>
                              <Button
                                size="sm"
                                variant={s.isActive ? 'danger' : 'primary'}
                                onClick={() =>
                                  toggleActive({
                                    token,
                                    userId: s._id as never,
                                    isActive: !s.isActive,
                                  })
                                }
                              >
                                {s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="md:hidden space-y-3">
                {staff.map((s) => (
                  <article
                    key={s._id}
                    className="bg-white border border-[#E8DDD0] rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#2B1D14]">{s.name}</h3>
                        <p className="text-xs text-[#6E5D50]">{s.username}</p>
                      </div>
                      <span
                        className={[
                          'text-xs font-semibold',
                          s.isActive ? 'text-[#2E7D32]' : 'text-[#6E5D50]',
                        ].join(' ')}
                      >
                        {s.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E5D50]">
                      Login terakhir: {s.lastLoginAt ? formatDateTimeID(s.lastLoginAt) : 'Belum pernah'}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={async () => {
                          const newHash = await hashPasswordSHA256('1234');
                          await resetPassword({
                            token,
                            userId: s._id as never,
                            newPasswordHash: newHash,
                          });
                          setToast({
                            id: Date.now(),
                            message: `Sandi ${s.username} direset ke 1234.`,
                          });
                        }}
                      >
                        Reset Sandi
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1"
                        variant={s.isActive ? 'danger' : 'primary'}
                        onClick={() =>
                          toggleActive({
                            token,
                            userId: s._id as never,
                            isActive: !s.isActive,
                          })
                        }
                      >
                        {s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Modal Tolak Waste (wajib alasan) */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Tolak Laporan Food Waste"
        subtitle="Alasan penolakan wajib diisi. Stok akan otomatis dikembalikan ke batch asal."
      >
        <form onSubmit={handleRejectWasteSubmit} className="space-y-4">
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Contoh: Salah input jumlah, fisik kemasan masih utuh."
            className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#E8DDD0] text-sm"
          />
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="danger" fullWidth>
              Tolak &amp; Kembalikan Stok
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Stock Opname */}
      <Modal
        open={Boolean(opnameTarget)}
        onClose={() => setOpnameTarget(null)}
        title={opnameTarget ? `Opname: ${opnameTarget.name}` : 'Stock Opname'}
        subtitle="Koreksi tercatat sebagai opname_adjustment (terpisah dari Food Waste)"
      >
        {opnameTarget && (
          <form onSubmit={handleConfirmOpname} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF6F0] border border-[#E8DDD0] text-xs">
              <div>
                <p className="text-[#6E5D50]">Stok Sistem</p>
                <p className="text-base font-bold tabular-nums">
                  {formatQty(opnameTarget.totalActiveQty, opnameTarget.baseUnit)}
                </p>
              </div>
              <div>
                <p className="text-[#6E5D50]">Selisih</p>
                <p
                  className={[
                    'text-base font-bold tabular-nums',
                    opnameDiff < 0
                      ? 'text-[#B3261E]'
                      : opnameDiff > 0
                      ? 'text-[#96591F]'
                      : 'text-[#2E7D32]',
                  ].join(' ')}
                >
                  {opnameDiff > 0 ? '+' : ''}
                  {formatQty(opnameDiff, opnameTarget.baseUnit)}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Stok Fisik ({opnameTarget.baseUnit})
              </label>
              <input
                type="number"
                required
                min="0"
                value={physicalQty}
                onChange={(e) => setPhysicalQty(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-[#E8DDD0] text-sm font-bold tabular-nums"
              />
            </div>

            {opnameDiff > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                  Tanggal Kedaluwarsa Fisik (untuk Batch Penyesuaian Baru) *
                </label>
                <DatePicker value={newBatchExpiry} onChange={setNewBatchExpiry} />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Catatan / Alasan Selisih *
              </label>
              <textarea
                rows={2}
                required
                value={opnameNotes}
                onChange={(e) => setOpnameNotes(e.target.value)}
                placeholder="Contoh: Selisih takar shift malam atau temuan kemasan terselip"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#E8DDD0] text-sm"
              />
            </div>

            <div className="flex gap-2">
              <Button variant="secondary" fullWidth onClick={() => setOpnameTarget(null)}>
                Batal
              </Button>
              <Button type="submit" fullWidth>
                Konfirmasi Koreksi
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Tambah Barista */}
      <Modal
        open={showAddStaff}
        onClose={() => setShowAddStaff(false)}
        title="Tambah Akun Barista"
      >
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={staffForm.name}
              onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Username</label>
            <input
              type="text"
              required
              value={staffForm.username}
              onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })}
              placeholder="sari.barista"
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2B1D14] mb-1">PIN Awal</label>
            <input
              type="text"
              required
              value={staffForm.pin}
              onChange={(e) => setStaffForm({ ...staffForm, pin: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setShowAddStaff(false)}>
              Batal
            </Button>
            <Button type="submit" fullWidth>
              Buat Akun
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
