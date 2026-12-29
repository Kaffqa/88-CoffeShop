import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Pencil, Plus } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatQty,
  formatRupiah,
  formatTanggalID,
  ZONE_LABELS,
  type StorageZone,
} from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { getHealthBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import type { ToastState } from '../../components/ui/ToastUndo';

interface IngredientRow {
  _id: string;
  name: string;
  codePrefix: string;
  category: 'minuman' | 'snack' | 'makanan';
  storageZone: StorageZone;
  baseUnit: 'ml' | 'gram' | 'butir' | 'pcs';
  purchaseUnitName: string;
  conversionQty: number;
  defaultPurchasePrice: number;
  unitCost: number;
  reorderPoint: number;
  openShelfLifeDays: number;
  totalActiveQty: number;
  activeBatchCount: number;
  isLowStock: boolean;
}

interface BatchRow {
  _id: string;
  batchCode: string;
  ingredientName: string;
  storageZone: StorageZone;
  baseUnit: string;
  availableQty: number;
  unitCost: number;
  effectiveExpiryDate: string;
  isOpened: boolean;
  effectiveStatus: string;
  health: string;
  daysLeft: number;
}

const EMPTY_FORM = {
  name: '',
  codePrefix: '',
  category: 'minuman' as 'minuman' | 'snack' | 'makanan',
  storageZone: 'chiller' as StorageZone,
  baseUnit: 'ml' as 'ml' | 'gram' | 'butir' | 'pcs',
  purchaseUnitName: 'Karton',
  conversionQty: '1000',
  defaultPurchasePrice: '18000',
  reorderPoint: '1000',
  openShelfLifeDays: '4',
};

export function SupervisorInventarisPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState<'katalog' | 'batch'>('katalog');
  const [zone, setZone] = useState<'all' | StorageZone>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const ingredients = useQuery(api.ingredients.listIngredients, {
    token,
    zone: zone === 'all' ? undefined : zone,
  }) as IngredientRow[] | undefined;

  const batches = useQuery(api.batches.listFefoBatches, {
    token,
    zone: zone === 'all' ? undefined : zone,
    includeAllStatuses: true,
  }) as BatchRow[] | undefined;

  const createMutation = useMutation(api.ingredients.createIngredient);
  const updateMutation = useMutation(api.ingredients.updateIngredient);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowModal(true);
  };

  const openEdit = (ing: IngredientRow) => {
    setEditingId(ing._id);
    setForm({
      name: ing.name,
      codePrefix: ing.codePrefix,
      category: ing.category,
      storageZone: ing.storageZone,
      baseUnit: ing.baseUnit,
      purchaseUnitName: ing.purchaseUnitName,
      conversionQty: String(ing.conversionQty),
      defaultPurchasePrice: String(ing.defaultPurchasePrice),
      reorderPoint: String(ing.reorderPoint),
      openShelfLifeDays: String(ing.openShelfLifeDays),
    });
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        token,
        name: form.name,
        codePrefix: form.codePrefix,
        category: form.category,
        storageZone: form.storageZone,
        baseUnit: form.baseUnit,
        purchaseUnitName: form.purchaseUnitName,
        conversionQty: Number(form.conversionQty),
        defaultPurchasePrice: Number(form.defaultPurchasePrice),
        reorderPoint: Number(form.reorderPoint),
        openShelfLifeDays: Number(form.openShelfLifeDays),
      };
      if (editingId) {
        await updateMutation({ ...payload, id: editingId as never });
        setToast({ id: Date.now(), message: 'Master bahan berhasil diperbarui.' });
      } else {
        await createMutation(payload);
        setToast({ id: Date.now(), message: 'Bahan baku baru ditambahkan.' });
      }
      setShowModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan bahan.');
    }
  };

  const computedUnitCost =
    Number(form.conversionQty) > 0 && Number(form.defaultPurchasePrice) > 0
      ? Number(form.defaultPurchasePrice) / Number(form.conversionQty)
      : 0;

  return (
    <AppShell
      title="Data Bahan & Batch"
      subtitle="Master bahan baku, masa simpan setelah dibuka, dan pemantauan seluruh batch FEFO"
      toast={toast}
      onDismissToast={() => setToast(null)}
      headerRight={
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Tambah Bahan
        </Button>
      }
    >
      {/* Tabs & Zone Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="inline-flex bg-white border border-[#E8DDD0] rounded-[4px] p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('katalog')}
            className={[
              'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer transition-colors',
              tab === 'katalog' ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50] hover:text-[#2B1D14]',
            ].join(' ')}
          >
            Katalog Bahan
          </button>
          <button
            type="button"
            onClick={() => setTab('batch')}
            className={[
              'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer transition-colors',
              tab === 'batch' ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50] hover:text-[#2B1D14]',
            ].join(' ')}
          >
            Manajemen Batch
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(['all', 'chiller', 'freezer', 'dry_storage'] as const).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone(z)}
              className={[
                'px-4 py-2 rounded-[4px] text-xs sm:text-sm font-semibold border whitespace-nowrap cursor-pointer transition-colors',
                zone === z
                  ? 'bg-[#96591F] text-white border-[#96591F]'
                  : 'bg-white text-[#6E5D50] border-[#E8DDD0] hover:bg-[#FAF6F0]',
              ].join(' ')}
            >
              {z === 'all' ? 'Semua' : ZONE_LABELS[z]}
            </button>
          ))}
        </div>
      </div>

      {tab === 'katalog' ? (
        ingredients === undefined ? (
          <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
            Memuat katalog bahan...
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                      <th className="py-3.5 px-4 font-medium">Bahan</th>
                      <th className="py-3.5 px-4 font-medium">Zona</th>
                      <th className="py-3.5 px-4 font-medium">Satuan Beli</th>
                      <th className="py-3.5 px-4 font-medium">HPP Ref.</th>
                      <th className="py-3.5 px-4 font-medium">Masa Buka</th>
                      <th className="py-3.5 px-4 font-medium">Stok Aktif</th>
                      <th className="py-3.5 px-4 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DDD0] text-sm">
                    {ingredients.map((ing) => (
                      <tr key={ing._id} className="hover:bg-[#FAF6F0]/60">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#2B1D14]">{ing.name}</p>
                          <p className="text-xs text-[#6E5D50]">
                            {ing.codePrefix} · {ing.category}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-[#6E5D50]">{ZONE_LABELS[ing.storageZone]}</td>
                        <td className="py-3 px-4 text-[#2B1D14] whitespace-nowrap">
                          {ing.purchaseUnitName} · {formatQty(ing.conversionQty, ing.baseUnit)}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-[#2B1D14]">
                          {formatRupiah(ing.unitCost)} / {ing.baseUnit}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-[#6E5D50]">
                          {ing.openShelfLifeDays} hari
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#2B1D14]">
                              {formatQty(ing.totalActiveQty, ing.baseUnit)}
                            </span>
                            {ing.isLowStock && (
                              <span className="text-xs font-semibold text-[#96591F]">Menipis</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button variant="secondary" size="sm" onClick={() => openEdit(ing)}>
                            <Pencil className="w-3.5 h-3.5" />
                            Ubah
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="md:hidden space-y-3">
              {ingredients.map((ing) => (
                <article
                  key={ing._id}
                  className="bg-white border border-[#E8DDD0] rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-[#2B1D14]">{ing.name}</h3>
                      <p className="text-xs text-[#6E5D50]">
                        {ing.codePrefix} · {ZONE_LABELS[ing.storageZone]}
                      </p>
                    </div>
                    {ing.isLowStock && (
                      <span className="text-xs font-semibold text-[#96591F]">Menipis</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[#E8DDD0] tabular-nums">
                    <div>
                      <p className="text-[#6E5D50]">HPP Ref.</p>
                      <p className="font-semibold text-[#2B1D14]">
                        {formatRupiah(ing.unitCost)} / {ing.baseUnit}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6E5D50]">Stok Aktif</p>
                      <p className="font-semibold text-[#2B1D14]">
                        {formatQty(ing.totalActiveQty, ing.baseUnit)}
                      </p>
                    </div>
                  </div>
                  <Button variant="secondary" fullWidth size="sm" onClick={() => openEdit(ing)}>
                    <Pencil className="w-3.5 h-3.5" />
                    Ubah Bahan
                  </Button>
                </article>
              ))}
            </div>
          </>
        )
      ) : batches === undefined ? (
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
          Memuat daftar batch...
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                    <th className="py-3.5 px-4 font-medium">Batch &amp; Bahan</th>
                    <th className="py-3.5 px-4 font-medium">Zona</th>
                    <th className="py-3.5 px-4 font-medium">Kemasan</th>
                    <th className="py-3.5 px-4 font-medium">Kedaluwarsa</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-4 font-medium text-right">Sisa &amp; Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDD0] text-sm">
                  {batches.map((b) => {
                    const health = getHealthBadge(b.health, b.daysLeft);
                    const colorClass =
                      health.tone === 'critical'
                        ? 'text-[#B3261E]'
                        : health.tone === 'warning'
                        ? 'text-[#96591F]'
                        : 'text-[#2E7D32]';
                    return (
                      <tr key={b._id} className="hover:bg-[#FAF6F0]/60">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#2B1D14]">{b.ingredientName}</p>
                          <p className="text-xs text-[#6E5D50] tabular-nums">{b.batchCode}</p>
                        </td>
                        <td className="py-3 px-4 text-[#6E5D50]">{ZONE_LABELS[b.storageZone]}</td>
                        <td className="py-3 px-4">
                          {b.isOpened ? (
                            <span className="text-xs font-medium text-[#96591F]">Terbuka</span>
                          ) : (
                            <span className="text-xs text-[#6E5D50]">Tersegel</span>
                          )}
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          {formatTanggalID(b.effectiveExpiryDate)}
                        </td>
                        <td className="py-3 px-4">
                          {b.effectiveStatus === 'active' ? (
                            <span className={['font-semibold whitespace-nowrap', colorClass].join(' ')}>
                              {health.label}
                            </span>
                          ) : (
                            <span
                              className={[
                                'font-semibold capitalize',
                                b.effectiveStatus === 'expired' ? 'text-[#B3261E]' : 'text-[#6E5D50]',
                              ].join(' ')}
                            >
                              {b.effectiveStatus}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <p className="font-semibold text-[#2B1D14]">
                            {formatQty(b.availableQty, b.baseUnit)}
                          </p>
                          <p className="text-xs text-[#6E5D50]">
                            {formatRupiah(b.availableQty * b.unitCost)}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {batches.map((b) => {
              const health = getHealthBadge(b.health, b.daysLeft);
              const colorClass =
                health.tone === 'critical'
                  ? 'text-[#B3261E]'
                  : health.tone === 'warning'
                  ? 'text-[#96591F]'
                  : 'text-[#2E7D32]';
              return (
                <article
                  key={b._id}
                  className="bg-white border border-[#E8DDD0] rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-[#2B1D14]">{b.ingredientName}</h3>
                      <p className="text-xs text-[#6E5D50] tabular-nums">
                        {b.batchCode} · {ZONE_LABELS[b.storageZone]}
                      </p>
                    </div>
                    <span
                      className={[
                        'text-xs font-semibold whitespace-nowrap',
                        b.effectiveStatus === 'active'
                          ? colorClass
                          : b.effectiveStatus === 'expired'
                          ? 'text-[#B3261E]'
                          : 'text-[#6E5D50]',
                      ].join(' ')}
                    >
                      {b.effectiveStatus === 'active' ? health.label : b.effectiveStatus}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E8DDD0] tabular-nums">
                    <span className="text-[#6E5D50]">
                      Exp {formatTanggalID(b.effectiveExpiryDate)}
                    </span>
                    <span className="font-semibold text-[#2B1D14]">
                      {formatQty(b.availableQty, b.baseUnit)} ({formatRupiah(b.availableQty * b.unitCost)})
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Modal Tambah / Ubah Bahan */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? 'Ubah Master Bahan' : 'Tambah Bahan Baku'}
        subtitle="Dilengkapi kolom masa simpan setelah kemasan dibuka (BR-01)"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Nama Bahan</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: Bubuk Matcha"
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Prefix Kode</label>
              <input
                type="text"
                required
                maxLength={5}
                value={form.codePrefix}
                onChange={(e) => setForm({ ...form, codePrefix: e.target.value.toUpperCase() })}
                placeholder="MTC"
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Kategori</label>
              <Select
                compact
                value={form.category}
                onChange={(val) =>
                  setForm({ ...form, category: val as 'minuman' | 'snack' | 'makanan' })
                }
                options={[
                  { value: 'minuman', label: 'Minuman' },
                  { value: 'snack', label: 'Snack' },
                  { value: 'makanan', label: 'Makanan' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Zona</label>
              <Select
                compact
                value={form.storageZone}
                onChange={(val) => setForm({ ...form, storageZone: val as StorageZone })}
                options={[
                  { value: 'chiller', label: 'Chiller (H-3)' },
                  { value: 'freezer', label: 'Freezer (H-7)' },
                  { value: 'dry_storage', label: 'Dry Storage (H-7)' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Satuan Pakai</label>
              <Select
                compact
                value={form.baseUnit}
                onChange={(val) =>
                  setForm({
                    ...form,
                    baseUnit: val as 'ml' | 'gram' | 'butir' | 'pcs',
                  })
                }
                options={[
                  { value: 'ml', label: 'ml' },
                  { value: 'gram', label: 'gram' },
                  { value: 'butir', label: 'butir' },
                  { value: 'pcs', label: 'pcs' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Satuan Beli</label>
              <input
                type="text"
                required
                value={form.purchaseUnitName}
                onChange={(e) => setForm({ ...form, purchaseUnitName: e.target.value })}
                placeholder="Pack / Karton"
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Isi per Kemasan
              </label>
              <input
                type="number"
                required
                min="1"
                value={form.conversionQty}
                onChange={(e) => setForm({ ...form, conversionQty: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Harga Beli (Rp)
              </label>
              <input
                type="number"
                required
                min="1"
                value={form.defaultPurchasePrice}
                onChange={(e) => setForm({ ...form, defaultPurchasePrice: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Batas Minimum Stok (ROP)
              </label>
              <input
                type="number"
                required
                min="0"
                value={form.reorderPoint}
                onChange={(e) => setForm({ ...form, reorderPoint: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Masa Simpan Setelah Dibuka (hari)
              </label>
              <input
                type="number"
                required
                min="0"
                value={form.openShelfLifeDays}
                onChange={(e) => setForm({ ...form, openShelfLifeDays: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#FAF6F0] border border-[#E8DDD0] text-xs flex items-center justify-between">
            <span className="text-[#6E5D50]">Estimasi Harga Pokok Satuan</span>
            <span className="font-bold text-[#4A2C17] tabular-nums">
              {formatRupiah(computedUnitCost)} / {form.baseUnit}
            </span>
          </div>

          {error && <p className="text-sm text-[#B3261E] font-medium">{error}</p>}

          <div className="flex gap-2 pt-1">
            <Button variant="secondary" fullWidth onClick={() => setShowModal(false)}>
              Batal
            </Button>
            <Button type="submit" fullWidth>
              Simpan Bahan
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
