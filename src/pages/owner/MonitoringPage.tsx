import { useState } from 'react';
import { useQuery } from 'convex/react';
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
import { getHealthBadge } from '../../components/ui/Badge';

interface BatchMonitor {
  _id: string;
  batchCode: string;
  ingredientName: string;
  storageZone: StorageZone;
  baseUnit: string;
  availableQty: number;
  assetValue: number;
  effectiveExpiryDate: string;
  isOpened: boolean;
  effectiveStatus: string;
  health: string;
  daysLeft: number;
}

interface PromoMonitor {
  _id: string;
  title: string;
  ingredientName: string;
  batchCode: string;
  normalPrice: number;
  promoPrice: number;
  soldCount: number;
  savedValueTotal: number;
  status: 'active' | 'closed';
}

export function OwnerMonitoringPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState<'batch' | 'promo'>('batch');

  const batches = useQuery(api.batches.listFefoBatches, {
    token,
    includeAllStatuses: true,
  }) as BatchMonitor[] | undefined;

  const promos = useQuery(api.promos.listPromoBundles, { token }) as PromoMonitor[] | undefined;

  return (
    <AppShell
      title="Monitoring Stok & Promo"
      subtitle="Pantau seluruh batch aktif/kedaluwarsa dan efektivitas paket promo (hanya baca)"
    >
      <div className="inline-flex bg-white border border-[#E8DDD0] rounded-[4px] p-1 mb-5">
        <button
          type="button"
          onClick={() => setTab('batch')}
          className={[
            'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer',
            tab === 'batch' ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50]',
          ].join(' ')}
        >
          Stok &amp; Batch
        </button>
        <button
          type="button"
          onClick={() => setTab('promo')}
          className={[
            'px-4 py-1.5 rounded-[3px] text-sm font-semibold cursor-pointer',
            tab === 'promo' ? 'bg-[#4A2C17] text-white' : 'text-[#6E5D50]',
          ].join(' ')}
        >
          Promo
        </button>
      </div>

      {tab === 'batch' ? (
        batches === undefined ? (
          <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
            Memuat data batch...
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                      <th className="py-3.5 px-4 font-medium">Bahan &amp; Batch</th>
                      <th className="py-3.5 px-4 font-medium">Zona</th>
                      <th className="py-3.5 px-4 font-medium">Kemasan</th>
                      <th className="py-3.5 px-4 font-medium">Kedaluwarsa</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Sisa</th>
                      <th className="py-3.5 px-4 font-medium text-right">Valuasi (Snapshot)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DDD0] text-sm">
                    {batches.map((b) => {
                      const health = getHealthBadge(b.health, b.daysLeft);
                      const statusColor =
                        health.tone === 'critical'
                          ? 'text-[#B3261E]'
                          : health.tone === 'warning'
                          ? 'text-[#96591F]'
                          : 'text-[#2E7D32]';
                      return (
                        <tr key={b._id}>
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
                              <span className={['font-semibold whitespace-nowrap', statusColor].join(' ')}>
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
                            {formatQty(b.availableQty, b.baseUnit)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-semibold">
                            {formatRupiah(b.assetValue)}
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
                const statusColor =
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
                            ? statusColor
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
                        {formatQty(b.availableQty, b.baseUnit)} · Exp {formatTanggalID(b.effectiveExpiryDate)}
                      </span>
                      <span className="font-bold text-[#2B1D14]">{formatRupiah(b.assetValue)}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )
      ) : promos === undefined ? (
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center text-sm text-[#6E5D50]">
          Memuat data promo...
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                    <th className="py-3.5 px-4 font-medium">Paket Promo</th>
                    <th className="py-3.5 px-4 font-medium">Bahan Kritis</th>
                    <th className="py-3.5 px-4 font-medium text-right">Normal</th>
                    <th className="py-3.5 px-4 font-medium text-right">Promo</th>
                    <th className="py-3.5 px-4 font-medium text-right">Terjual</th>
                    <th className="py-3.5 px-4 font-medium text-right">Terselamatkan</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDD0] text-sm">
                  {promos.map((p) => (
                    <tr key={p._id}>
                      <td className="py-3 px-4 font-semibold text-[#2B1D14]">{p.title}</td>
                      <td className="py-3 px-4 text-xs text-[#6E5D50]">
                        {p.ingredientName} ({p.batchCode})
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#6E5D50]">
                        {formatRupiah(p.normalPrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#96591F]">
                        {formatRupiah(p.promoPrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{p.soldCount}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-[#2E7D32]">
                        {formatRupiah(p.savedValueTotal)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={[
                            'text-xs font-semibold',
                            p.status === 'active' ? 'text-[#2E7D32]' : 'text-[#6E5D50]',
                          ].join(' ')}
                        >
                          {p.status === 'active' ? 'Aktif' : 'Selesai'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {promos.map((p) => (
              <article
                key={p._id}
                className="bg-white border border-[#E8DDD0] rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[#2B1D14]">{p.title}</h3>
                    <p className="text-xs text-[#6E5D50]">
                      {p.ingredientName} ({p.batchCode})
                    </p>
                  </div>
                  <span
                    className={[
                      'text-xs font-semibold',
                      p.status === 'active' ? 'text-[#2E7D32]' : 'text-[#6E5D50]',
                    ].join(' ')}
                  >
                    {p.status === 'active' ? 'Aktif' : 'Selesai'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E8DDD0] tabular-nums">
                  <span className="text-[#6E5D50]">
                    {formatRupiah(p.promoPrice)} · Terjual {p.soldCount}
                  </span>
                  <span className="font-bold text-[#2E7D32]">
                    +{formatRupiah(p.savedValueTotal)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
