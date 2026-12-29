import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import { Trash2 } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatDateTimeID,
  formatQty,
  formatRupiah,
  WASTE_CATEGORY_LABELS,
  type WasteReasonCategory,
} from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/Select';
import type { ToastState } from '../../components/ui/ToastUndo';

interface BatchOption {
  _id: string;
  batchCode: string;
  ingredientName: string;
  baseUnit: string;
  availableQty: number;
  unitCost: number;
  effectiveStatus: string;
}

interface WasteLogItem {
  _id: string;
  batchCode: string;
  ingredientName: string;
  baseUnit: string;
  qty: number;
  lossValue: number;
  reasonCategory: WasteReasonCategory;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: number;
}

export function BaristaWastePage() {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const prefillBatchId = searchParams.get('batchId');

  const batches = useQuery(api.batches.listFefoBatches, { token }) as BatchOption[] | undefined;
  const myLogs = useQuery(api.waste.listWasteLogs, { token, onlyMine: true }) as
    | WasteLogItem[]
    | undefined;
  const reportWasteMutation = useMutation(api.waste.reportWaste);

  const [batchId, setBatchId] = useState('');
  const [qty, setQty] = useState('');
  const [category, setCategory] = useState<WasteReasonCategory>('serving');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!batches || batches.length === 0) return;
    if (prefillBatchId) {
      const found = batches.find((b) => b._id === prefillBatchId);
      if (found) {
        setBatchId(found._id);
        setQty(String(found.availableQty));
        setCategory('storage');
        setNotes('Dipindahkan otomatis dari batch kedaluwarsa');
        return;
      }
    }
    if (!batchId || !batches.some((b) => b._id === batchId)) {
      setBatchId(batches[0]._id);
    }
  }, [batches, prefillBatchId, batchId]);

  const selectedBatch = useMemo(
    () => batches?.find((b) => b._id === batchId) ?? null,
    [batches, batchId]
  );

  const numericQty = qty.trim() === '' ? 0 : Number(qty);
  const isQtyInvalid =
    qty.trim() !== '' && (!Number.isFinite(numericQty) || numericQty <= 0);
  const isQtyExceedsStock =
    Boolean(selectedBatch) &&
    Number.isFinite(numericQty) &&
    numericQty > (selectedBatch?.availableQty ?? 0);

  const estimatedLoss =
    selectedBatch &&
    Number.isFinite(numericQty) &&
    numericQty > 0 &&
    numericQty <= selectedBatch.availableQty
      ? Math.round(numericQty * selectedBatch.unitCost)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedBatch) {
      setError('Pilih batch terlebih dahulu.');
      return;
    }
    const numQty = Number(qty);
    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError('Jumlah terbuang harus > 0.');
      return;
    }
    if (numQty > selectedBatch.availableQty) {
      setError(`Maksimal ${formatQty(selectedBatch.availableQty, selectedBatch.baseUnit)}.`);
      return;
    }
    setBusy(true);
    try {
      await reportWasteMutation({
        token,
        batchId: selectedBatch._id as never,
        qty: numQty,
        reasonCategory: category,
        notes: notes.trim() || undefined,
      });
      setQty('');
      setNotes('');
      setToast({
        id: Date.now(),
        message: 'Laporan food waste terkirim (stok ditahan menunggu verifikasi Supervisor).',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan waste.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Pencatatan Food Waste"
      subtitle="Stok ditahan sementara hingga diverifikasi Supervisor (auto-rollback jika ditolak)"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6">
          <Card headerTitle="Form Laporan Food Waste">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="waste-batch" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
                  Pilih Batch
                </label>
                <Select
                  id="waste-batch"
                  value={batchId}
                  onChange={(newId) => {
                    setBatchId(newId);
                    setError('');
                    const nextBatch = batches?.find((b) => b._id === newId);
                    if (nextBatch && Number(qty) > nextBatch.availableQty) {
                      setQty('');
                    }
                  }}
                  placeholder="Pilih kode batch..."
                  options={(batches ?? []).map((b) => ({
                    value: b._id,
                    label: `${b.batchCode} · ${b.ingredientName}`,
                    sublabel: `Sisa ${formatQty(b.availableQty, b.baseUnit)}`,
                    badgeText: b.effectiveStatus === 'expired' ? 'KEDALUWARSA' : undefined,
                    badgeTone: b.effectiveStatus === 'expired' ? 'critical' : undefined,
                  }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="waste-qty" className="block text-sm font-semibold text-[#2B1D14]">
                      Jumlah Terbuang ({selectedBatch?.baseUnit ?? 'unit'})
                    </label>
                    {selectedBatch && (
                      <button
                        type="button"
                        onClick={() => {
                          setQty(String(selectedBatch.availableQty));
                          setError('');
                        }}
                        className="text-xs font-semibold text-[#96591F] hover:text-[#4A2C17] cursor-pointer"
                      >
                        Semua Sisa
                      </button>
                    )}
                  </div>
                  <input
                    id="waste-qty"
                    type="number"
                    min="1"
                    max={selectedBatch?.availableQty}
                    value={qty}
                    onChange={(e) => {
                      setQty(e.target.value);
                      setError('');
                    }}
                    placeholder="0"
                    className={[
                      'w-full min-h-[44px] px-3.5 rounded-[10px] border text-sm font-semibold tabular-nums focus:outline-none focus:ring-2',
                      isQtyExceedsStock || isQtyInvalid
                        ? 'border-[#B3261E] bg-[#B3261E]/[0.04] focus:ring-[#B3261E]/30'
                        : 'border-[#E8DDD0] focus:ring-[#96591F]/30 focus:border-[#96591F]',
                    ].join(' ')}
                  />
                  {selectedBatch && (
                    <p
                      className={[
                        'text-[11px] mt-1 tabular-nums',
                        isQtyExceedsStock ? 'text-[#B3261E] font-semibold' : 'text-[#6E5D50]',
                      ].join(' ')}
                    >
                      {isQtyExceedsStock
                        ? `Melebihi sisa stok! Maksimal ${formatQty(selectedBatch.availableQty, selectedBatch.baseUnit)}.`
                        : `Maks: ${formatQty(selectedBatch.availableQty, selectedBatch.baseUnit)} · HPP ${formatRupiah(selectedBatch.unitCost)}/${selectedBatch.baseUnit}`}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="waste-category" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
                    Kategori Penyebab *
                  </label>
                  <Select
                    id="waste-category"
                    value={category}
                    onChange={(val) => setCategory(val as WasteReasonCategory)}
                    options={[
                      { value: 'storage', label: WASTE_CATEGORY_LABELS.storage },
                      { value: 'preparation', label: WASTE_CATEGORY_LABELS.preparation },
                      { value: 'serving', label: WASTE_CATEGORY_LABELS.serving },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="waste-notes" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
                  Catatan Tambahan
                </label>
                <textarea
                  id="waste-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Tumpah saat steaming, gosong, atau kemasan bocor"
                  className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#E8DDD0] text-sm"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E8DDD0] flex items-center justify-between gap-3">
                <div>
                  <span className="block text-sm font-medium text-[#6E5D50]">Estimasi Kerugian</span>
                  {selectedBatch && !isQtyExceedsStock && !isQtyInvalid && numericQty > 0 && (
                    <span className="block text-[11px] text-[#6E5D50] tabular-nums mt-0.5">
                      {formatQty(numericQty, selectedBatch.baseUnit)} × {formatRupiah(selectedBatch.unitCost)}
                    </span>
                  )}
                </div>
                <span className="text-lg font-bold text-[#B3261E] tabular-nums">
                  {isQtyExceedsStock ? 'Melebihi stok' : formatRupiah(estimatedLoss)}
                </span>
              </div>

              {error && <p className="text-sm text-[#B3261E] font-medium">{error}</p>}

              <Button
                type="submit"
                fullWidth
                size="lg"
                disabled={busy || !selectedBatch || isQtyExceedsStock || isQtyInvalid}
              >
                {busy ? 'Mengirim...' : 'Simpan Laporan'}
              </Button>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card headerTitle="Riwayat Laporan Saya">
            {myLogs === undefined ? (
              <p className="text-sm text-[#6E5D50]">Memuat riwayat...</p>
            ) : myLogs.length === 0 ? (
              <EmptyState
                icon={<Trash2 className="w-5 h-5" />}
                title="Belum ada riwayat waste"
                description="Laporan food waste yang Anda catat akan muncul di sini beserta status verifikasinya."
              />
            ) : (
              <div className="space-y-3">
                {myLogs.map((log) => (
                  <div
                    key={log._id}
                    className="p-3.5 rounded-xl border border-[#E8DDD0] bg-[#FAF6F0]/50 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-[#2B1D14]">
                          {log.ingredientName}{' '}
                          <span className="text-xs font-normal text-[#6E5D50]">
                            ({log.batchCode})
                          </span>
                        </p>
                        <p className="text-xs text-[#6E5D50]">
                          {formatDateTimeID(log.createdAt)} · {log.reasonCategory}
                        </p>
                      </div>
                      <Badge
                        tone={
                          log.status === 'approved'
                            ? 'safe'
                            : log.status === 'rejected'
                            ? 'critical'
                            : 'warning'
                        }
                      >
                        {log.status === 'approved'
                          ? 'Diterima'
                          : log.status === 'rejected'
                          ? 'Ditolak'
                          : 'Menunggu'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="font-medium text-[#2B1D14] tabular-nums">
                        {formatQty(log.qty, log.baseUnit)}
                      </span>
                      <span className="font-bold text-[#B3261E] tabular-nums">
                        {formatRupiah(log.lossValue)}
                      </span>
                    </div>
                    {log.notes && <p className="text-xs text-[#6E5D50]">{log.notes}</p>}
                    {log.status === 'rejected' && log.rejectionReason && (
                      <p className="text-xs text-[#B3261E] bg-[#B3261E]/10 px-2.5 py-1.5 rounded-lg">
                        Alasan ditolak: {log.rejectionReason} (stok dikembalikan)
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
