import { useQuery } from 'convex/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import { formatRupiah } from '../../lib/format';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';

interface OwnerKPIs {
  activeAssetValue: number;
  unrecordedExpiredLoss: number;
  savedPromoValue: number;
  verifiedWasteLoss: number;
  assetByZone: Array<{ zone: string; value: number; fill: string }>;
  trendDays: Array<{ date: string; label: string; waste: number; promoSaved: number }>;
  activePromoCount: number;
  closedPromoCount: number;
}

export function OwnerDashboardPage() {
  const { token } = useAuth();
  const kpis = useQuery(api.reports.getOwnerDashboardKPIs, { token }) as OwnerKPIs | undefined;

  return (
    <AppShell
      title="Dashboard Eksekutif Owner"
      subtitle="Ringkasan valuasi aset aktif, potensi kerugian belum tercatat, dan efektivitas promo (Read-Only)"
    >
      {/* 4 KPI Utama (BR-04) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#6E5D50]">Valuasi Aset Aktif</p>
          <p className="text-2xl font-bold text-[#2E7D32] tabular-nums mt-1.5">
            {kpis ? formatRupiah(kpis.activeAssetValue) : 'Memuat...'}
          </p>
          <p className="text-[11px] text-[#6E5D50] mt-1">Batch aktif &amp; belum kedaluwarsa</p>
        </div>

        <div className="bg-white border border-[#B3261E]/30 rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#6E5D50]">Potensi Kerugian Belum Tercatat</p>
          <p className="text-2xl font-bold text-[#B3261E] tabular-nums mt-1.5">
            {kpis ? formatRupiah(kpis.unrecordedExpiredLoss) : 'Memuat...'}
          </p>
          <p className="text-[11px] text-[#6E5D50] mt-1">
            Batch kedaluwarsa menunggu persetujuan waste
          </p>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#6E5D50]">Nilai Terselamatkan Promo</p>
          <p className="text-2xl font-bold text-[#96591F] tabular-nums mt-1.5">
            {kpis ? formatRupiah(kpis.savedPromoValue) : 'Memuat...'}
          </p>
          <p className="text-[11px] text-[#6E5D50] mt-1">
            {kpis ? `${kpis.activePromoCount} aktif · ${kpis.closedPromoCount} selesai` : 'Memuat...'}
          </p>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#6E5D50]">Total Kerugian Waste</p>
          <p className="text-2xl font-bold text-[#2B1D14] tabular-nums mt-1.5">
            {kpis ? formatRupiah(kpis.verifiedWasteLoss) : 'Memuat...'}
          </p>
          <p className="text-[11px] text-[#6E5D50] mt-1">Laporan waste yang sudah disetujui</p>
        </div>
      </div>

      {/* Grafik Tren & Distribusi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <Card headerTitle="Tren Food Waste vs Penyelamatan Promo (7 Hari Terakhir)">
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={kpis?.trendDays ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD0" />
                  <XAxis dataKey="label" tick={{ fill: '#6E5D50', fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: '#6E5D50', fontSize: 11 }}
                    tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(value: number) => formatRupiah(value)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="waste"
                    name="Waste Disetujui"
                    stroke="#B3261E"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="promoSaved"
                    name="Terselamatkan Promo"
                    stroke="#2E7D32"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card headerTitle="Distribusi Aset Aktif per Zona">
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={kpis?.assetByZone ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD0" />
                  <XAxis dataKey="zone" tick={{ fill: '#6E5D50', fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: '#6E5D50', fontSize: 11 }}
                    tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(value: number) => formatRupiah(value)} />
                  <Bar dataKey="value" name="Nilai Aset" radius={[8, 8, 0, 0]}>
                    {(kpis?.assetByZone ?? []).map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
