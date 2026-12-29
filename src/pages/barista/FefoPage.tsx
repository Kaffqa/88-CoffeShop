import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import {
  AlertTriangle,
  PackageOpen,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatQty,
  formatRupiah,
  formatTanggalID,
  getTodayWIB,
  ZONE_LABELS,
  type StorageZone,
} from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { Badge, getHealthBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { DatePicker } from '../../components/ui/DatePicker';
import { Select } from '../../components/ui/Select';
import type { ToastState } from '../../components/ui/ToastUndo';

interface FefoBatch {
  _id: string;
  ingredientId: string;
  batchCode: string;
  ingredientName: string;
  storageZone: StorageZone;
  baseUnit: string;
  purchaseUnitName: string;
  conversionQty: number;
  availableQty: number;
  reservedWasteQty: number;
  totalActiveIngredientQty: number;
  totalActiveBatchCount: number;
  packageExpiryDate: string;
  openedAt?: string;
  effectiveExpiryDate: string;
  isOpened: boolean;
  openShelfLifeDays: number;
  effectiveStatus: string;
  health: 'safe' | 'critical' | 'expired';
  daysLeft: number;
}

interface IngredientItem {
  _id: string;
  name: string;
  storageZone: StorageZone;
  baseUnit: string;
  purchaseUnitName: string;
  conversionQty: number;
  defaultPurchasePrice: number;
}

const ZONE_FILTERS: Array<{ key: 'all' | StorageZone; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'chiller', label: 'Chiller' },
  { key: 'freezer', label: 'Freezer' },
  { key: 'dry_storage', label: 'Dry Storage' },
];

export function BaristaFefoPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [zoneFilter, setZoneFilter] = useState<'all' | StorageZone>('all');
  const [toast, setToast] = useState<ToastState | null>(null);

  // Modal Pakai Bahan & Peringatan Lompat FEFO
  const [selectedBatch, setSelectedBatch] = useState<FefoBatch | null>(null);
  const [recommendedBatch, setRecommendedBatch] = useState<FefoBatch | null>(null);
  const [showSkipWarning, setShowSkipWarning] = useState(false);
  const [consumeQty, setConsumeQty] = useState('');
  const [skipReason, setSkipReason] = useState('');
  const [consumeError, setConsumeError] = useState('');

  // Modal Tambah Barang Masuk (multi-tanggal dalam 1 submit)
  const [showIncoming, setShowIncoming] = useState(false);
  const [incIngredientId, setIncIngredientId] = useState('');
  const [incPrice, setIncPrice] = useState('');
  const [incRows, setIncRows] = useState<Array<{ qtyPack: string; packageExpiryDate: string }>>([
    { qtyPack: '1', packageExpiryDate: getTodayWIB() },
  ]);
  const [incError, setIncError] = useState('');
  const [busy, setBusy] = useState(false);

  const batches = useQuery(api.batches.listFefoBatches, {
    token,
    zone: zoneFilter === 'all' ? undefined : zoneFilter,
  }) as FefoBatch[] | undefined;

  const ingredients = useQuery(api.ingredients.listIngredients, {
    token,
  }) as IngredientItem[] | undefined;

  const markOpenedMutation = useMutation(api.batches.markBatchOpened);
  const consumeMutation = useMutation(api.batches.consumeBatch);
  const undoMutation = useMutation(api.batches.undoMovement);
  const submitIncomingMutation = useMutation(api.batches.submitIncomingDraft);

  const selectedIncomingIng = useMemo(
    () => ingredients?.find((i) => i._id === incIngredientId) ?? null,
    [ingredients, incIngredientId]
  );

  const openIncomingModal = () => {
    setIncError('');
    const first = ingredients?.[0];
    if (first && !incIngredientId) {
      setIncIngredientId(first._id);
      setIncPrice(String(first.defaultPurchasePrice));
    }
    setIncRows([{ qtyPack: '1', packageExpiryDate: getTodayWIB() }]);
    setShowIncoming(true);
  };

  const handleClickPakai = (batch: FefoBatch) => {
    setConsumeError('');
    setSkipReason('');
    setConsumeQty('');
    const earlier = (batches ?? []).find(
      (b) =>
        b.ingredientId === batch.ingredientId &&
        b._id !== batch._id &&
        b.effectiveStatus === 'active' &&
        b.availableQty > 0 &&
        b.effectiveExpiryDate < batch.effectiveExpiryDate
    );
    setSelectedBatch(batch);
    if (earlier) {
      setRecommendedBatch(earlier);
      setShowSkipWarning(true);
    } else {
      setRecommendedBatch(null);
      setShowSkipWarning(false);
    }
  };

  const handleMarkOpened = async (batch: FefoBatch) => {
    try {
      const res = await markOpenedMutation({ token, batchId: batch._id as never });
      setToast({
        id: Date.now(),
        message: res.split
          ? `Kemasan dibuka! Sub-batch baru ${res.batchCode} dibuat (exp ${formatTanggalID(res.effectiveExpiryDate)}).`
          : `Batch ${batch.batchCode} ditandai dibuka (exp ${formatTanggalID(res.effectiveExpiryDate)}).`,
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal menandai kemasan dibuka.',
      });
    }
  };

  const handleConfirmConsume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;
    const qty = Number(consumeQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setConsumeError('Masukkan jumlah pemakaian yang valid (> 0).');
      return;
    }
    if (qty > selectedBatch.availableQty) {
      setConsumeError(`Maksimal ${formatQty(selectedBatch.availableQty, selectedBatch.baseUnit)}.`);
      return;
    }
    setBusy(true);
    setConsumeError('');
    try {
      const res = await consumeMutation({
        token,
        batchId: selectedBatch._id as never,
        qty,
        skipFefoReason: skipReason || undefined,
      });
      const usedLabel = `${selectedBatch.ingredientName} ${formatQty(qty, selectedBatch.baseUnit)}`;
      setSelectedBatch(null);
      setToast({
        id: Date.now(),
        message: `Dipakai: ${usedLabel}`,
        durationMs: 5000,
        onUndo: res.movementId
          ? async () => {
              await undoMutation({ token, movementId: res.movementId as never });
            }
          : undefined,
      });
    } catch (err) {
      setConsumeError(err instanceof Error ? err.message : 'Gagal mencatat pemakaian.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitIncoming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incIngredientId) {
      setIncError('Pilih bahan terlebih dahulu.');
      return;
    }
    const price = Number(incPrice);
    if (!Number.isFinite(price) || price <= 0) {
      setIncError('Harga beli per kemasan harus > 0.');
      return;
    }
    const parsedRows = incRows.map((r) => ({
      qtyPack: Number(r.qtyPack),
      packageExpiryDate: r.packageExpiryDate,
    }));
    if (parsedRows.some((r) => !Number.isFinite(r.qtyPack) || r.qtyPack <= 0 || !r.packageExpiryDate)) {
      setIncError('Pastikan setiap baris memiliki jumlah kemasan > 0 dan tanggal kedaluwarsa valid.');
      return;
    }
    setBusy(true);
    setIncError('');
    try {
      await submitIncomingMutation({
        token,
        ingredientId: incIngredientId as never,
        purchasePriceUsed: price,
        rows: parsedRows,
      });
      setShowIncoming(false);
      setToast({
        id: Date.now(),
        message: 'Draf barang masuk terkirim. Menunggu verifikasi Supervisor.',
      });
    } catch (err) {
      setIncError(err instanceof Error ? err.message : 'Gagal mengirim draf barang masuk.');
    } finally {
      setBusy(false);
    }
  };

  const quickPresets = selectedBatch
    ? [250, 500, 1000, selectedBatch.availableQty].filter(
        (v, i, arr) => v > 0 && v <= selectedBatch.availableQty && arr.indexOf(v) === i
      )
    : [];

  return (
    <AppShell
      title="Prioritas FEFO"
      subtitle="Urutan kedaluwarsa efektif terdekat (First Expired, First Out)"
      toast={toast}
      onDismissToast={() => setToast(null)}
      headerRight={
        <Button onClick={openIncomingModal}>
          <Plus className="w-4 h-4" />
          Barang Masuk
        </Button>
      }
    >
      {/* Filter Zona (Kotak) + Keterangan Urutan */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {ZONE_FILTERS.map((z) => {
            const active = zoneFilter === z.key;
            return (
              <button
                key={z.key}
                type="button"
                onClick={() => setZoneFilter(z.key)}
                className={[
                  'px-5 py-2.5 rounded-[4px] text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer',
                  active
                    ? 'bg-[#4A2C17] text-white border-[#4A2C17]'
                    : 'bg-white text-[#6E5D50] border-[#E8DDD0] hover:bg-[#FAF6F0] hover:text-[#2B1D14]',
                ].join(' ')}
              >
                {z.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#6E5D50] whitespace-nowrap shrink-0">
          Urutan Kedaluwarsa Terdekat
        </p>
      </div>

      {batches === undefined ? (
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
          Memuat daftar batch FEFO...
        </div>
      ) : batches.length === 0 ? (
        <EmptyState
          icon={<PackageOpen className="w-5 h-5" />}
          title="Belum ada batch aktif di zona ini"
          description="Catat barang masuk baru agar Supervisor dapat memverifikasi dan menambahkannya ke antrean FEFO."
          action={<Button onClick={openIncomingModal}>+ Barang Masuk</Button>}
        />
      ) : (
        <>
          {/* Tabel Desktop (>=768px) */}
          <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                    <th className="py-4 px-5 font-medium">Bahan</th>
                    <th className="py-4 px-4 font-medium">Zona</th>
                    <th className="py-4 px-4 font-medium">Tanggal Buka</th>
                    <th className="py-4 px-4 font-medium">Kedaluwarsa</th>
                    <th className="py-4 px-4 font-medium">Status</th>
                    <th className="py-4 px-4 font-medium">Sisa Batch</th>
                    <th className="py-4 px-4 font-medium">Stok</th>
                    <th className="py-4 px-5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDD0] text-sm">
                  {batches.map((b) => {
                    const badge = getHealthBadge(b.health, b.daysLeft);
                    const isExpired = b.effectiveStatus === 'expired' || b.health === 'expired';
                    const statusTextColor =
                      badge.tone === 'critical'
                        ? 'text-[#B3261E]'
                        : badge.tone === 'warning'
                        ? 'text-[#96591F]'
                        : 'text-[#2E7D32]';
                    return (
                      <tr
                        key={b._id}
                        className={[
                          'transition-colors',
                          isExpired ? 'bg-[#B3261E]/[0.04]' : 'hover:bg-[#FAF6F0]/60',
                        ].join(' ')}
                      >
                        <td className="py-4 px-5">
                          <p className="font-semibold text-[#2B1D14]">{b.ingredientName}</p>
                          <p className="text-xs text-[#6E5D50] tabular-nums mt-0.5">{b.batchCode}</p>
                        </td>
                        <td className="py-4 px-4 text-[#2B1D14]">{ZONE_LABELS[b.storageZone]}</td>
                        <td className="py-4 px-4 tabular-nums">
                          {b.isOpened ? (
                            <span className="font-medium text-[#96591F]">
                              {formatTanggalID(b.openedAt)}
                            </span>
                          ) : (
                            <span className="text-[#2B1D14]">Belum dibuka</span>
                          )}
                        </td>
                        <td className="py-4 px-4 tabular-nums text-[#2B1D14]">
                          {formatTanggalID(b.effectiveExpiryDate)}
                        </td>
                        <td className="py-4 px-4">
                          <span className={['font-semibold whitespace-nowrap', statusTextColor].join(' ')}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-4 px-4 tabular-nums">
                          <p className="font-medium text-[#2B1D14]">
                            {formatQty(b.availableQty, b.baseUnit)}
                          </p>
                          {b.reservedWasteQty > 0 && (
                            <p className="text-[11px] text-[#B3261E]">
                              Tertahan: {formatQty(b.reservedWasteQty, b.baseUnit)}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-4 tabular-nums">
                          <p className="font-medium text-[#2B1D14]">
                            {formatQty(b.totalActiveIngredientQty, b.baseUnit)}
                          </p>
                          <p className="text-xs text-[#6E5D50] mt-0.5">
                            {b.totalActiveBatchCount} Batch
                          </p>
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-end gap-2">
                            {isExpired ? (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => navigate(`/barista/waste?batchId=${b._id}`)}
                              >
                                Ke Food Waste
                              </Button>
                            ) : (
                              <>
                                {!b.isOpened && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleMarkOpened(b)}
                                  >
                                    Tandai Dibuka
                                  </Button>
                                )}
                                <Button size="sm" onClick={() => handleClickPakai(b)}>
                                  Pakai
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card List Mobile (<768px) */}
          <div className="md:hidden space-y-3">
            {batches.map((b) => {
              const badge = getHealthBadge(b.health, b.daysLeft);
              const isExpired = b.effectiveStatus === 'expired' || b.health === 'expired';
              const statusTextColor =
                badge.tone === 'critical'
                  ? 'text-[#B3261E]'
                  : badge.tone === 'warning'
                  ? 'text-[#96591F]'
                  : 'text-[#2E7D32]';
              return (
                <article
                  key={b._id}
                  className={[
                    'bg-white border rounded-2xl p-4',
                    isExpired ? 'border-[#B3261E]/40 bg-[#B3261E]/[0.03]' : 'border-[#E8DDD0]',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-[#2B1D14] truncate">{b.ingredientName}</h3>
                      <p className="text-xs text-[#6E5D50] tabular-nums">
                        {b.batchCode} · {ZONE_LABELS[b.storageZone]}
                      </p>
                    </div>
                    <span className={['text-xs font-semibold whitespace-nowrap', statusTextColor].join(' ')}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-[#E8DDD0] text-xs">
                    <div>
                      <p className="text-[#6E5D50]">Kedaluwarsa</p>
                      <p className="font-semibold text-[#2B1D14] tabular-nums mt-0.5">
                        {formatTanggalID(b.effectiveExpiryDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6E5D50]">Sisa Batch</p>
                      <p className="font-semibold text-[#2B1D14] tabular-nums mt-0.5">
                        {formatQty(b.availableQty, b.baseUnit)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-3">
                    {b.isOpened ? (
                      <span className="text-xs font-medium text-[#96591F] tabular-nums">
                        Dibuka {formatTanggalID(b.openedAt)}
                      </span>
                    ) : (
                      <span className="text-xs text-[#6E5D50]">Belum dibuka</span>
                    )}
                    <span className="text-xs text-[#6E5D50] tabular-nums">
                      Total: {formatQty(b.totalActiveIngredientQty, b.baseUnit)} ({b.totalActiveBatchCount} Batch)
                    </span>
                  </div>
                  {b.reservedWasteQty > 0 && (
                    <p className="text-[11px] font-medium text-[#B3261E] mt-1">
                      Tertahan: {formatQty(b.reservedWasteQty, b.baseUnit)}
                    </p>
                  )}

                  <div className="flex items-center gap-2 mt-3">
                    {isExpired ? (
                      <Button
                        variant="danger"
                        fullWidth
                        onClick={() => navigate(`/barista/waste?batchId=${b._id}`)}
                      >
                        Pindahkan ke Food Waste Log
                      </Button>
                    ) : (
                      <>
                        {!b.isOpened && (
                          <Button
                            variant="secondary"
                            className="flex-1"
                            onClick={() => handleMarkOpened(b)}
                          >
                            Tandai Dibuka
                          </Button>
                        )}
                        <Button className="flex-1" onClick={() => handleClickPakai(b)}>
                          Pakai
                        </Button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Modal Peringatan Lompat Urutan FEFO (BR-02) */}
      <Modal
        open={showSkipWarning && Boolean(selectedBatch) && Boolean(recommendedBatch)}
        onClose={() => {
          setShowSkipWarning(false);
          setSelectedBatch(null);
        }}
        title="Pakai batch ini dulu"
        subtitle="Terdapat batch dengan tanggal kedaluwarsa lebih dekat"
      >
        {selectedBatch && recommendedBatch && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl border-2 border-[#2E7D32] bg-[#2E7D32]/5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-[#2E7D32]">DISARANKAN</span>
                <Badge tone="safe">{recommendedBatch.batchCode}</Badge>
              </div>
              <p className="text-sm font-semibold text-[#2B1D14]">
                Kedaluwarsa {formatTanggalID(recommendedBatch.effectiveExpiryDate)} · Sisa{' '}
                {formatQty(recommendedBatch.availableQty, recommendedBatch.baseUnit)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[#F2B632] bg-[#F2B632]/10">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-[#2B1D14] flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  TIDAK DISARANKAN (Pilihan Anda)
                </span>
                <Badge tone="warning">{selectedBatch.batchCode}</Badge>
              </div>
              <p className="text-sm text-[#2B1D14]">
                Kedaluwarsa {formatTanggalID(selectedBatch.effectiveExpiryDate)} · Sisa{' '}
                {formatQty(selectedBatch.availableQty, selectedBatch.baseUnit)}
              </p>
            </div>

            <div>
              <label htmlFor="skip-reason" className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Alasan jika tetap melewati urutan (opsional)
              </label>
              <input
                id="skip-reason"
                type="text"
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
                placeholder="Contoh: Batch teratas sedang dipakai di bar lain"
                className="w-full min-h-[44px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#96591F]/30"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                fullWidth
                onClick={() => {
                  setSelectedBatch(recommendedBatch);
                  setShowSkipWarning(false);
                }}
              >
                Ikuti Saran ({recommendedBatch.batchCode})
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setSkipReason((r) => r.trim() || 'Pilihan manual Barista');
                  setShowSkipWarning(false);
                }}
              >
                Tetap Pakai Pilihan Saya
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Pakai Bahan */}
      <Modal
        open={!showSkipWarning && Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title={selectedBatch ? `Pakai ${selectedBatch.ingredientName}` : 'Pakai Bahan'}
        subtitle={
          selectedBatch
            ? `Batch ${selectedBatch.batchCode} · Sisa ${formatQty(selectedBatch.availableQty, selectedBatch.baseUnit)}`
            : undefined
        }
      >
        {selectedBatch && (
          <form onSubmit={handleConfirmConsume} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF6F0] border border-[#E8DDD0] text-xs">
              <div>
                <p className="text-[#6E5D50]">Zona</p>
                <p className="font-semibold text-[#2B1D14] mt-0.5">
                  {ZONE_LABELS[selectedBatch.storageZone]}
                </p>
              </div>
              <div>
                <p className="text-[#6E5D50]">Kedaluwarsa Efektif</p>
                <p className="font-semibold text-[#2B1D14] tabular-nums mt-0.5">
                  {formatTanggalID(selectedBatch.effectiveExpiryDate)}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="consume-qty" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
                Jumlah dipakai ({selectedBatch.baseUnit})
              </label>
              <input
                id="consume-qty"
                type="number"
                min="1"
                max={selectedBatch.availableQty}
                value={consumeQty}
                onChange={(e) => setConsumeQty(e.target.value)}
                placeholder="0"
                className="w-full min-h-[46px] px-3.5 rounded-[10px] border border-[#E8DDD0] text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#96591F]/30"
              />
              {quickPresets.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {quickPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setConsumeQty(String(preset))}
                      className="px-3 py-1.5 rounded-lg border border-[#E8DDD0] bg-[#FAF6F0] hover:bg-[#E8DDD0] text-xs font-semibold text-[#2B1D14] tabular-nums cursor-pointer"
                    >
                      {preset.toLocaleString('id-ID')} {selectedBatch.baseUnit}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {consumeError && <p className="text-sm text-[#B3261E] font-medium">{consumeError}</p>}

            <div className="flex gap-2 pt-2">
              <Button variant="secondary" fullWidth onClick={() => setSelectedBatch(null)}>
                Batal
              </Button>
              <Button type="submit" fullWidth disabled={busy}>
                {busy ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Tambah Barang Masuk (Multi-Tanggal) */}
      <Modal
        open={showIncoming}
        onClose={() => setShowIncoming(false)}
        title="Draf Barang Masuk"
        subtitle="Boleh isi harga beli nota (tidak mengubah harga master). Menunggu verifikasi Supervisor."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmitIncoming} className="space-y-4">
          <div>
            <label htmlFor="incoming-ingredient" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">Bahan Baku</label>
            <Select
              id="incoming-ingredient"
              value={incIngredientId}
              onChange={(val) => {
                setIncIngredientId(val);
                const found = ingredients?.find((i) => i._id === val);
                if (found) setIncPrice(String(found.defaultPurchasePrice));
              }}
              placeholder="Pilih bahan baku..."
              options={(ingredients ?? []).map((ing) => ({
                value: ing._id,
                label: ing.name,
                sublabel: `${ZONE_LABELS[ing.storageZone]} · 1 ${ing.purchaseUnitName} = ${formatQty(ing.conversionQty, ing.baseUnit)}`,
              }))}
            />
          </div>

          {selectedIncomingIng && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF6F0] border border-[#E8DDD0] text-xs">
              <div>
                <p className="text-[#6E5D50]">Satuan Beli &amp; Isi</p>
                <p className="font-semibold text-[#2B1D14] mt-0.5">
                  1 {selectedIncomingIng.purchaseUnitName} ={' '}
                  {formatQty(selectedIncomingIng.conversionQty, selectedIncomingIng.baseUnit)}
                </p>
              </div>
              <div>
                <p className="text-[#6E5D50]">Harga Referensi Master</p>
                <p className="font-semibold text-[#2B1D14] tabular-nums mt-0.5">
                  {formatRupiah(selectedIncomingIng.defaultPurchasePrice)} /{' '}
                  {selectedIncomingIng.purchaseUnitName}
                </p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="incoming-price" className="block text-sm font-semibold text-[#2B1D14] mb-1.5">
              Harga Beli Nota per Kemasan (Rp)
            </label>
            <input
              id="incoming-price"
              type="number"
              min="1"
              value={incPrice}
              onChange={(e) => setIncPrice(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#2B1D14]">
                Daftar Tanggal Kedaluwarsa
              </label>
              <button
                type="button"
                onClick={() =>
                  setIncRows((r) => [...r, { qtyPack: '1', packageExpiryDate: getTodayWIB() }])
                }
                className="text-xs font-semibold text-[#96591F] hover:underline cursor-pointer"
              >
                + Tambah Baris Tanggal
              </button>
            </div>
            {incRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <label className="block text-[11px] text-[#6E5D50] mb-1">
                    Jml {selectedIncomingIng?.purchaseUnitName ?? 'Pack'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={row.qtyPack}
                    onChange={(e) =>
                      setIncRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, qtyPack: e.target.value } : r))
                      )
                    }
                    className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
                  />
                </div>
                <div className={incRows.length > 1 ? 'col-span-6' : 'col-span-8'}>
                  <label className="block text-[11px] text-[#6E5D50] mb-1">
                    Tanggal Kedaluwarsa
                  </label>
                  <DatePicker
                    compact
                    value={row.packageExpiryDate}
                    onChange={(val) =>
                      setIncRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, packageExpiryDate: val } : r))
                      )
                    }
                  />
                </div>
                {incRows.length > 1 && (
                  <div className="col-span-2">
                    <button
                      type="button"
                      onClick={() => setIncRows((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus baris"
                      className="w-full min-h-[42px] flex items-center justify-center rounded-[10px] border border-[#E8DDD0] text-[#B3261E] hover:bg-[#B3261E]/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {incError && <p className="text-sm text-[#B3261E] font-medium">{incError}</p>}

          <div className="flex gap-2 pt-2">
            <Button variant="secondary" fullWidth onClick={() => setShowIncoming(false)}>
              Batal
            </Button>
            <Button type="submit" fullWidth disabled={busy}>
              {busy ? 'Mengirim...' : 'Kirim Draf Verifikasi'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
