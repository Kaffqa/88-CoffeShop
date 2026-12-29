import React, { useMemo, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Copy, Plus, Tag } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import { formatRupiah, ZONE_LABELS, type StorageZone } from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/Select';
import type { ToastState } from '../../components/ui/ToastUndo';

interface CriticalBatch {
  _id: string;
  batchCode: string;
  ingredientName: string;
  storageZone: StorageZone;
  baseUnit: string;
  availableQty: number;
  unitCost: number;
  daysLeft: number;
  defaultCriticalQty: number;
}

interface CompanionMenu {
  _id: string;
  menuName: string;
  category: 'coffee' | 'ice_coffee' | 'milkbase' | 'snack';
  estimatedCost: number;
  sellingPrice: number;
  isActive: boolean;
}

interface PromoBundle {
  _id: string;
  title: string;
  ingredientName: string;
  batchCode: string;
  normalPrice: number;
  minSafePrice: number;
  promoPrice: number;
  promoCopyText: string;
  soldCount: number;
  savedValueTotal: number;
  status: 'active' | 'closed';
}

export function SupervisorPromoPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState<'promo' | 'menu'>('promo');
  const [toast, setToast] = useState<ToastState | null>(null);

  const recs = useQuery(api.promos.getPromoRecommendations, { token }) as
    | { criticalBatches: CriticalBatch[]; companionMenus: CompanionMenu[] }
    | undefined;
  const promos = useQuery(api.promos.listPromoBundles, { token }) as PromoBundle[] | undefined;
  const menusAll = useQuery(api.ingredients.listCompanionMenus, {
    token,
    includeInactive: true,
  }) as CompanionMenu[] | undefined;

  const createPromo = useMutation(api.promos.createPromoBundle);
  const togglePromo = useMutation(api.promos.togglePromoStatus);
  const createMenu = useMutation(api.ingredients.createCompanionMenu);

  // Generator state
  const [batchId, setBatchId] = useState('');
  const [menuId, setMenuId] = useState('');
  const [criticalQty, setCriticalQty] = useState('150');
  const [promoTitle, setPromoTitle] = useState('');
  const [normalPrice, setNormalPrice] = useState('26000');
  const [promoPrice, setPromoPrice] = useState('20000');
  const [error, setError] = useState('');

  // Menu Pendamping modal
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [menuForm, setMenuForm] = useState({
    menuName: '',
    category: 'ice_coffee' as CompanionMenu['category'],
    estimatedCost: '6500',
    sellingPrice: '16000',
  });

  const selectedBatch = useMemo(
    () => recs?.criticalBatches.find((b) => b._id === batchId) ?? recs?.criticalBatches[0] ?? null,
    [recs, batchId]
  );
  const selectedMenu = useMemo(
    () => recs?.companionMenus.find((m) => m._id === menuId) ?? recs?.companionMenus[0] ?? null,
    [recs, menuId]
  );

  const minSafePrice =
    selectedBatch && selectedMenu
      ? Math.round(Number(criticalQty || 0) * selectedBatch.unitCost + selectedMenu.estimatedCost)
      : 0;
  const isSafe = Number(promoPrice) >= minSafePrice && minSafePrice > 0;

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedBatch || !selectedMenu) {
      setError('Pilih batch kritis dan menu pendamping.');
      return;
    }
    const title = promoTitle.trim() || `${selectedMenu.menuName} + ${selectedBatch.ingredientName}`;
    try {
      await createPromo({
        token,
        title,
        criticalBatchId: selectedBatch._id as never,
        criticalQtyPerPack: Number(criticalQty),
        companionMenuId: selectedMenu._id as never,
        normalPrice: Number(normalPrice),
        promoPrice: Number(promoPrice),
      });
      setPromoTitle('');
      setToast({ id: Date.now(), message: `Promo "${title}" berhasil diaktifkan!` });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat promo.');
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast({ id: Date.now(), message: 'Draf teks promo disalin ke clipboard!' });
    } catch {
      setToast({ id: Date.now(), tone: 'error', message: 'Tidak dapat menyalin teks.' });
    }
  };

  const handleCreateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createMenu({
        token,
        menuName: menuForm.menuName,
        category: menuForm.category,
        estimatedCost: Number(menuForm.estimatedCost),
        sellingPrice: Number(menuForm.sellingPrice),
      });
      setShowMenuModal(false);
      setMenuForm({
        menuName: '',
        category: 'ice_coffee',
        estimatedCost: '6500',
        sellingPrice: '16000',
      });
      setToast({ id: Date.now(), message: 'Menu pendamping ditambahkan.' });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal menambah menu.',
      });
    }
  };

  return (
    <AppShell
      title="Promo Bahan Kritis"
      subtitle="Rekomendasi paket promo di atas batas minimum aman HPP & kelola Menu Pendamping"
      toast={toast}
      onDismissToast={() => setToast(null)}
      headerRight={
        tab === 'menu' ? (
          <Button onClick={() => setShowMenuModal(true)}>
            <Plus className="w-4 h-4" />
            Tambah Menu
          </Button>
        ) : undefined
      }
    >
      <div className="inline-flex bg-white border border-[#E8DDD0] rounded-[4px] p-1 mb-5">
        <button
          type="button"
          onClick={() => setTab('promo')}
          className={[
            'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer',
            tab === 'promo' ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50]',
          ].join(' ')}
        >
          Promo Kritis
        </button>
        <button
          type="button"
          onClick={() => setTab('menu')}
          className={[
            'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer',
            tab === 'menu' ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50]',
          ].join(' ')}
        >
          Menu Pendamping
        </button>
      </div>

      {tab === 'promo' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5">
            <Card headerTitle="Buat Paket Promo Baru">
              {!recs || recs.criticalBatches.length === 0 ? (
                <EmptyState
                  icon={<Tag className="w-5 h-5" />}
                  title="Belum ada batch kritis"
                  description="Generator akan aktif ketika ada batch Chiller H-3 atau Dry/Freezer H-7."
                />
              ) : (
                <form onSubmit={handleCreatePromo} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                      Batch Kritis
                    </label>
                    <Select
                      compact
                      value={selectedBatch?._id ?? ''}
                      onChange={(val) => {
                        setBatchId(val);
                        const found = recs.criticalBatches.find((b) => b._id === val);
                        if (found) setCriticalQty(String(found.defaultCriticalQty));
                      }}
                      options={recs.criticalBatches.map((b) => ({
                        value: b._id,
                        label: `${b.batchCode} · ${b.ingredientName}`,
                        sublabel: ZONE_LABELS[b.storageZone],
                        badgeText: b.daysLeft === 0 ? 'Hari Ini' : `H-${b.daysLeft}`,
                        badgeTone: 'critical',
                      }))}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                      Menu Pendamping
                    </label>
                    <Select
                      compact
                      value={selectedMenu?._id ?? ''}
                      onChange={setMenuId}
                      options={recs.companionMenus.map((m) => ({
                        value: m._id,
                        label: m.menuName,
                        sublabel: `Normal ${formatRupiah(m.sellingPrice)}`,
                      }))}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                      Nama Paket (opsional)
                    </label>
                    <input
                      type="text"
                      value={promoTitle}
                      onChange={(e) => setPromoTitle(e.target.value)}
                      placeholder="Contoh: Ice Coffee Palm Sugar + Kentang Goreng"
                      className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E5D50] mb-1">
                        Takaran ({selectedBatch?.baseUnit})
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={criticalQty}
                        onChange={(e) => setCriticalQty(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#E8DDD0] text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E5D50] mb-1">
                        Normal (Rp)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={normalPrice}
                        onChange={(e) => setNormalPrice(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#E8DDD0] text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E5D50] mb-1">
                        Promo (Rp)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={promoPrice}
                        onChange={(e) => setPromoPrice(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#E8DDD0] text-sm tabular-nums font-bold"
                      />
                    </div>
                  </div>

                  <div
                    className={[
                      'p-3 rounded-xl border text-xs',
                      isSafe
                        ? 'bg-[#2E7D32]/10 border-[#2E7D32]/30 text-[#2E7D32]'
                        : 'bg-[#B3261E]/10 border-[#B3261E]/30 text-[#B3261E]',
                    ].join(' ')}
                  >
                    Batas minimum aman (HPP gabungan):{' '}
                    <strong className="tabular-nums">{formatRupiah(minSafePrice)}</strong>{' '}
                    {isSafe ? '· Harga aman ✓' : '· Di bawah HPP!'}
                  </div>

                  {error && <p className="text-sm text-[#B3261E] font-medium">{error}</p>}

                  <Button type="submit" fullWidth disabled={!isSafe}>
                    Aktifkan Promo
                  </Button>
                </form>
              )}
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card headerTitle="Daftar Paket Promo">
              <div className="space-y-3">
                {(promos ?? []).map((p) => (
                  <div
                    key={p._id}
                    className="p-4 rounded-xl border border-[#E8DDD0] bg-[#FAF6F0]/50 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#2B1D14]">{p.title}</p>
                        <p className="text-xs text-[#6E5D50]">
                          {p.ingredientName} ({p.batchCode}) · Terjual {p.soldCount} paket ·
                          Terselamatkan {formatRupiah(p.savedValueTotal)}
                        </p>
                      </div>
                      <Badge tone={p.status === 'active' ? 'safe' : 'neutral'}>
                        {p.status === 'active' ? 'Aktif' : 'Ditutup'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between flex-wrap gap-2 text-xs tabular-nums">
                      <span>
                        Promo: <strong className="text-[#96591F]">{formatRupiah(p.promoPrice)}</strong>{' '}
                        <span className="text-[#6E5D50] line-through">
                          {formatRupiah(p.normalPrice)}
                        </span>{' '}
                        (Min: {formatRupiah(p.minSafePrice)})
                      </span>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleCopy(p.promoCopyText)}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Salin Draf Promo
                        </Button>
                        <Button
                          size="sm"
                          variant={p.status === 'active' ? 'danger' : 'primary'}
                          onClick={async () => {
                            try {
                              await togglePromo({
                                token,
                                promoId: p._id as never,
                                status: p.status === 'active' ? 'closed' : 'active',
                              });
                            } catch (err) {
                              setToast({
                                id: Date.now(),
                                tone: 'error',
                                message: err instanceof Error ? err.message : 'Gagal ubah status.',
                              });
                            }
                          }}
                        >
                          {p.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : menusAll === undefined ? (
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
          Memuat daftar menu pendamping...
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                    <th className="py-3.5 px-4 font-medium">Nama Menu</th>
                    <th className="py-3.5 px-4 font-medium">Kelompok</th>
                    <th className="py-3.5 px-4 font-medium text-right">Estimasi HPP</th>
                    <th className="py-3.5 px-4 font-medium text-right">Harga Jual Normal</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDD0] text-sm">
                  {menusAll.map((m) => (
                    <tr key={m._id} className="hover:bg-[#FAF6F0]/60">
                      <td className="py-3 px-4 font-semibold text-[#2B1D14]">{m.menuName}</td>
                      <td className="py-3 px-4 text-[#6E5D50] capitalize">
                        {m.category.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatRupiah(m.estimatedCost)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {formatRupiah(m.sellingPrice)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={[
                            'text-xs font-semibold',
                            m.isActive ? 'text-[#2E7D32]' : 'text-[#6E5D50]',
                          ].join(' ')}
                        >
                          {m.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {menusAll.map((m) => (
              <article
                key={m._id}
                className="bg-white border border-[#E8DDD0] rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[#2B1D14]">{m.menuName}</h3>
                    <p className="text-xs text-[#6E5D50] capitalize">
                      {m.category.replace('_', ' ')}
                    </p>
                  </div>
                  <span
                    className={[
                      'text-xs font-semibold',
                      m.isActive ? 'text-[#2E7D32]' : 'text-[#6E5D50]',
                    ].join(' ')}
                  >
                    {m.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E8DDD0] tabular-nums">
                  <span className="text-[#6E5D50]">HPP: {formatRupiah(m.estimatedCost)}</span>
                  <span className="font-bold text-[#2B1D14]">
                    Normal: {formatRupiah(m.sellingPrice)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <Modal
        open={showMenuModal}
        onClose={() => setShowMenuModal(false)}
        title="Tambah Menu Pendamping"
        subtitle="Referensi 4–6 menu utama 88 Coffee untuk generator promo"
      >
        <form onSubmit={handleCreateMenu} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Nama Menu</label>
            <input
              type="text"
              required
              value={menuForm.menuName}
              onChange={(e) => setMenuForm({ ...menuForm, menuName: e.target.value })}
              placeholder="Contoh: Ice Coffee Caramel (Normal)"
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2B1D14] mb-1">Kelompok</label>
            <Select
              compact
              value={menuForm.category}
              onChange={(val) =>
                setMenuForm({ ...menuForm, category: val as CompanionMenu['category'] })
              }
              options={[
                { value: 'coffee', label: 'Traditional Coffee' },
                { value: 'ice_coffee', label: 'Ice Coffee' },
                { value: 'milkbase', label: 'Milkbase' },
                { value: 'snack', label: 'Cemilan / Snack' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Estimasi HPP (Rp)
              </label>
              <input
                type="number"
                required
                min="1"
                value={menuForm.estimatedCost}
                onChange={(e) => setMenuForm({ ...menuForm, estimatedCost: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2B1D14] mb-1">
                Harga Normal (Rp)
              </label>
              <input
                type="number"
                required
                min="1"
                value={menuForm.sellingPrice}
                onChange={(e) => setMenuForm({ ...menuForm, sellingPrice: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8DDD0] text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setShowMenuModal(false)}>
              Batal
            </Button>
            <Button type="submit" fullWidth>
              Simpan Menu
            </Button>
          </div>
        </form>
      </Modal>

    </AppShell>
  );
}
