import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import { AlertTriangle, CheckCircle2, ClipboardList, Package, Tag } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatDateTimeID,
  formatQty,
  formatRupiah,
  formatTanggalID,
  ZONE_LABELS,
  type StorageZone,
} from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { DatePicker } from '../../components/ui/DatePicker';
import type { ToastState } from '../../components/ui/ToastUndo';

interface PendingBatch {
  _id: string;
  batchCode: string;
  initialQty: number;
  purchasePriceUsed: number;
  packageExpiryDate: string;
}

interface PendingGroup {
  groupId: string;
  ingredientName: string;
  storageZone: StorageZone;
  baseUnit: string;
  purchaseUnitName: string;
  conversionQty: number;
  submittedByName: string;
  createdAt: number;
  totalQty: number;
  totalCost: number;
  batches: PendingBatch[];
}

interface DashboardSummary {
  criticalCount: number;
  lowStockCount: number;
  pendingIncomingCount: number;
  pendingWasteCount: number;
  wasteToday: number;
  criticalAlerts: Array<{
    batchId: string;
    batchCode: string;
    ingredientName: string;
    storageZone: string;
    daysLeft: number;
    effectiveExpiryDate: string;
    availableQty: number;
    baseUnit: string;
    isExpired: boolean;
  }>;
  lowStockItems: Array<{
    _id: string;
    name: string;
    storageZone: string;
    baseUnit: string;
    reorderPoint: number;
    availableQty: number;
  }>;
}

export function SupervisorDashboardPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const summary = useQuery(api.reports.getSupervisorDashboardSummary, { token }) as
    | DashboardSummary
    | undefined;
  const pendingGroups = useQuery(api.batches.listPendingIncomingGroups, { token }) as
    | PendingGroup[]
    | undefined;
  const verifyMutation = useMutation(api.batches.verifyIncomingBatch);

  const [activeGroup, setActiveGroup] = useState<PendingGroup | null>(null);
  const [edits, setEdits] = useState<
    Record<string, { qty: string; expiry: string; price: string; rejectReason: string }>
  >({});
  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const openVerifyModal = (group: PendingGroup) => {
    const initial: Record<string, { qty: string; expiry: string; price: string; rejectReason: string }> = {};
    for (const b of group.batches) {
      initial[b._id] = {
        qty: String(b.initialQty),
        expiry: b.packageExpiryDate,
        price: String(b.purchasePriceUsed),
        rejectReason: '',
      };
    }
    setEdits(initial);
    setActiveGroup(group);
  };

  const handleAction = async (
    batch: PendingBatch,
    action: 'approve' | 'correct_and_approve' | 'reject'
  ) => {
    const e = edits[batch._id];
    if (action === 'reject' && !e?.rejectReason.trim()) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: 'Alasan penolakan wajib diisi sebelum menolak batch.',
      });
      return;
    }
    setBusyBatchId(batch._id);
    try {
      await verifyMutation({
        token,
        batchId: batch._id as never,
        action,
        correctedQty: action === 'correct_and_approve' ? Number(e.qty) : undefined,
        correctedExpiryDate: action === 'correct_and_approve' ? e.expiry : undefined,
        correctedPurchasePrice: action === 'correct_and_approve' ? Number(e.price) : undefined,
        rejectionReason: action === 'reject' ? e.rejectReason : undefined,
      });
      setToast({
        id: Date.now(),
        message:
          action === 'reject'
            ? `Batch ${batch.batchCode} ditolak.`
            : `Batch ${batch.batchCode} disahkan ke stok aktif.`,
      });
      setActiveGroup((prev) => {
        if (!prev) return null;
        const remaining = prev.batches.filter((x) => x._id !== batch._id);
        return remaining.length === 0 ? null : { ...prev, batches: remaining };
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal memverifikasi batch.',
      });
    } finally {
      setBusyBatchId(null);
    }
  };

  return (
    <AppShell
      title="Dashboard Utama"
      subtitle="Ringkasan peringatan dini FEFO, stok menipis, dan antrean verifikasi"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Batch Kritis / Expired</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#B3261E] tabular-nums mt-1">
            {summary?.criticalCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Stok Menipis</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#2B1D14] tabular-nums mt-1">
            {summary?.lowStockCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Menunggu Verifikasi</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#96591F] tabular-nums mt-1">
            {(summary?.pendingIncomingCount ?? 0) + (summary?.pendingWasteCount ?? 0)}
          </p>
        </div>
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Waste Hari Ini</p>
          <p className="text-xl sm:text-2xl font-bold text-[#B3261E] tabular-nums mt-1">
            {formatRupiah(summary?.wasteToday ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Peringatan Dini */}
        <div className="lg:col-span-7 space-y-5">
          <Card headerTitle="Peringatan Dini (H-3 Chiller / H-7 Dry & Freezer)">
            {!summary ? (
              <p className="text-sm text-[#6E5D50]">Memuat peringatan...</p>
            ) : summary.criticalAlerts.length === 0 && summary.lowStockItems.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="w-5 h-5 text-[#2E7D32]" />}
                title="Semua bahan dalam kondisi aman"
                description="Tidak ada batch mendekati kedaluwarsa atau stok di bawah batas minimum."
              />
            ) : (
              <div className="space-y-3">
                {summary.criticalAlerts.map((alert) => (
                  <div
                    key={alert.batchId}
                    className="p-3.5 rounded-xl border border-[#E8DDD0] bg-[#FAF6F0]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-sm text-[#2B1D14]">
                          {alert.batchCode} · {alert.ingredientName}
                        </p>
                        <Badge tone="critical">
                          {alert.isExpired
                            ? 'KEDALUWARSA'
                            : alert.daysLeft === 0
                            ? 'Hari Ini'
                            : `Kritis H-${alert.daysLeft}`}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#6E5D50] mt-1 tabular-nums">
                        {ZONE_LABELS[alert.storageZone as StorageZone]} · Exp{' '}
                        {formatTanggalID(alert.effectiveExpiryDate)} · Sisa{' '}
                        {formatQty(alert.availableQty, alert.baseUnit)}
                      </p>
                    </div>
                    {!alert.isExpired ? (
                      <Button
                        size="sm"
                        onClick={() => navigate('/supervisor/promo')}
                        className="shrink-0"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        Buat Promo
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => navigate('/supervisor/audit')}
                        className="shrink-0"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Cek Waste
                      </Button>
                    )}
                  </div>
                ))}

                {summary.lowStockItems.map((item) => (
                  <div
                    key={item._id}
                    className="p-3.5 rounded-xl border border-[#F2B632]/60 bg-[#F2B632]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-sm text-[#2B1D14]">{item.name}</p>
                        <Badge tone="warning">Stok Menipis</Badge>
                      </div>
                      <p className="text-xs text-[#6E5D50] mt-1 tabular-nums">
                        {ZONE_LABELS[item.storageZone as StorageZone]} · Sisa{' '}
                        {formatQty(item.availableQty, item.baseUnit)} / Min{' '}
                        {formatQty(item.reorderPoint, item.baseUnit)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate('/supervisor/inventaris')}
                    >
                      <Package className="w-3.5 h-3.5" />
                      Lihat Bahan
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Antrean Verifikasi Barang Masuk */}
        <div className="lg:col-span-5">
          <Card headerTitle="Verifikasi Barang Masuk">
            {pendingGroups === undefined ? (
              <p className="text-sm text-[#6E5D50]">Memuat antrean...</p>
            ) : pendingGroups.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="w-5 h-5" />}
                title="Tidak ada draf menunggu verifikasi"
                description="Semua pengiriman bahan dari Barista sudah diverifikasi."
              />
            ) : (
              <div className="space-y-3">
                {pendingGroups.map((g) => (
                  <div
                    key={g.groupId}
                    className="p-3.5 rounded-xl border border-[#E8DDD0] bg-[#FAF6F0]/60 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#2B1D14]">{g.ingredientName}</p>
                        <p className="text-xs text-[#6E5D50]">
                          {g.submittedByName} · {formatDateTimeID(g.createdAt)}
                        </p>
                      </div>
                      <Badge tone="warning">{g.batches.length} Batch</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#6E5D50]">
                        Total: <strong className="text-[#2B1D14]">{formatQty(g.totalQty, g.baseUnit)}</strong>
                      </span>
                      <span className="font-bold text-[#4A2C17]">{formatRupiah(g.totalCost)}</span>
                    </div>
                    <Button size="sm" fullWidth onClick={() => openVerifyModal(g)}>
                      Verifikasi (Sahkan / Koreksi / Tolak)
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Modal Verifikasi Barang Masuk (3 Aksi) */}
      <Modal
        open={Boolean(activeGroup)}
        onClose={() => setActiveGroup(null)}
        title={activeGroup ? `Verifikasi: ${activeGroup.ingredientName}` : 'Verifikasi'}
        subtitle="Cek fisik, koreksi jika perlu, atau tolak dengan alasan wajib"
        maxWidthClass="max-w-2xl"
      >
        {activeGroup && (
          <div className="space-y-4">
            {activeGroup.batches.map((b) => {
              const edit = edits[b._id] ?? {
                qty: String(b.initialQty),
                expiry: b.packageExpiryDate,
                price: String(b.purchasePriceUsed),
                rejectReason: '',
              };
              const busy = busyBatchId === b._id;
              return (
                <div
                  key={b._id}
                  className="p-4 rounded-xl border border-[#E8DDD0] bg-[#FAF6F0]/50 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-sm text-[#2B1D14] tabular-nums">{b.batchCode}</p>
                    <span className="text-xs text-[#6E5D50]">
                      HPP snapshot:{' '}
                      {formatRupiah(Number(edit.price || 0) / activeGroup.conversionQty)} /{' '}
                      {activeGroup.baseUnit}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E5D50] mb-1">
                        Qty ({activeGroup.baseUnit})
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={edit.qty}
                        onChange={(e) =>
                          setEdits((p) => ({
                            ...p,
                            [b._id]: { ...edit, qty: e.target.value },
                          }))
                        }
                        className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-[#E8DDD0] bg-white text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E5D50] mb-1">
                        Kedaluwarsa
                      </label>
                      <DatePicker
                        compact
                        value={edit.expiry}
                        onChange={(val) =>
                          setEdits((p) => ({
                            ...p,
                            [b._id]: { ...edit, expiry: val },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E5D50] mb-1">
                        Harga / {activeGroup.purchaseUnitName} (Rp)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={edit.price}
                        onChange={(e) =>
                          setEdits((p) => ({
                            ...p,
                            [b._id]: { ...edit, price: e.target.value },
                          }))
                        }
                        className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-[#E8DDD0] bg-white text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={edit.rejectReason}
                      onChange={(e) =>
                        setEdits((p) => ({
                          ...p,
                          [b._id]: { ...edit, rejectReason: e.target.value },
                        }))
                      }
                      placeholder="Alasan penolakan (wajib jika menekan Tolak)"
                      className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-[#E8DDD0] bg-white text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => handleAction(b, 'approve')}
                    >
                      Sahkan Ke Stok
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => handleAction(b, 'correct_and_approve')}
                    >
                      Koreksi &amp; Sahkan
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => handleAction(b, 'reject')}
                    >
                      Tolak
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
