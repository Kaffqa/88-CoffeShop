import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Tag } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import { formatQty, formatRupiah } from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { Badge, getHealthBadge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import type { ToastState } from '../../components/ui/ToastUndo';

interface PromoItem {
  _id: string;
  title: string;
  ingredientName: string;
  baseUnit: string;
  batchCode: string;
  batchAvailableQty: number;
  criticalQtyPerPack: number;
  normalPrice: number;
  promoPrice: number;
  soldCount: number;
  savedValueTotal: number;
  daysLeft: number;
  isBatchExpired: boolean;
  estimatedPacksLeft: number;
}

export function BaristaPromoPage() {
  const { token } = useAuth();
  const promos = useQuery(api.promos.listPromoBundles, { token, status: 'active' }) as
    | PromoItem[]
    | undefined;
  const recordSaleMutation = useMutation(api.promos.recordPromoSale);
  const undoMutation = useMutation(api.batches.undoMovement);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const handleSold = async (promo: PromoItem) => {
    setBusyId(promo._id);
    try {
      const res = await recordSaleMutation({ token, promoId: promo._id as never });
      setToast({
        id: Date.now(),
        durationMs: 5000,
        message: res.autoClosed
          ? `Terjual! Batch habis, promo "${promo.title}" otomatis ditutup.`
          : `Promo terjual (+1) · Terselamatkan ${formatRupiah(res.savedValue)}`,
        onUndo:
          res.movementId && !res.autoClosed
            ? async () => {
                await undoMutation({ token, movementId: res.movementId as never });
              }
            : undefined,
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal mencatat promo terjual.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="Promo Aktif Hari Ini"
      subtitle="Tawarkan paket promo bahan kritis ke pelanggan, lalu catat setiap paket terjual"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {promos === undefined ? (
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
          Memuat promo aktif...
        </div>
      ) : promos.length === 0 ? (
        <EmptyState
          icon={<Tag className="w-5 h-5" />}
          title="Tidak ada promo bahan kritis aktif"
          description="Supervisor akan mengaktifkan paket promo otomatis ketika ada batch yang mendekati kedaluwarsa."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {promos.map((p) => {
            const badge = getHealthBadge(p.isBatchExpired ? 'expired' : 'critical', p.daysLeft);
            const disabled = p.isBatchExpired || busyId === p._id;
            return (
              <article
                key={p._id}
                className="bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="bg-[#4A2C17] text-white px-5 py-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#E8DDD0] truncate">
                    {p.ingredientName} · {p.batchCode}
                  </span>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#2B1D14] leading-snug">{p.title}</h3>
                    <div className="flex items-baseline gap-2.5 mt-2">
                      <span className="text-2xl font-bold text-[#96591F] tabular-nums">
                        {formatRupiah(p.promoPrice)}
                      </span>
                      <span className="text-sm text-[#6E5D50] line-through tabular-nums">
                        {formatRupiah(p.normalPrice)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4 p-3 rounded-xl bg-[#FAF6F0] border border-[#E8DDD0] text-xs">
                      <div>
                        <p className="text-[#6E5D50]">Sisa Bahan Kritis</p>
                        <p className="font-semibold text-[#2B1D14] tabular-nums mt-0.5">
                          {formatQty(p.batchAvailableQty, p.baseUnit)} (± {p.estimatedPacksLeft} paket)
                        </p>
                      </div>
                      <div>
                        <p className="text-[#6E5D50]">Terjual</p>
                        <p className="font-semibold text-[#2B1D14] tabular-nums mt-0.5">
                          {p.soldCount} Paket
                        </p>
                      </div>
                    </div>
                  </div>

                  <Button
                    size="lg"
                    fullWidth
                    disabled={disabled}
                    onClick={() => handleSold(p)}
                  >
                    {p.isBatchExpired
                      ? 'Batch Kedaluwarsa (Terkunci)'
                      : busyId === p._id
                      ? 'Menyimpan...'
                      : 'Catat Terjual (+1)'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
