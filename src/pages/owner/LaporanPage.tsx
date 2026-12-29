import { useState } from 'react';
import { useQuery } from 'convex/react';
import { Download } from 'lucide-react';
import { api } from '../../lib/convexApi';
import { useAuth } from '../../context/AuthContext';
import {
  addDaysISO,
  formatDateTimeID,
  formatQty,
  formatRupiah,
  getTodayWIB,
} from '../../lib/format';
import { exportLaporanExcel, type ExportDataset } from '../../lib/exportExcel';
import { exportLaporanPdf } from '../../lib/exportPdf';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { DatePicker } from '../../components/ui/DatePicker';
import { Select } from '../../components/ui/Select';

export function OwnerLaporanPage() {
  const { token } = useAuth();
  const [startDate, setStartDate] = useState(addDaysISO(getTodayWIB(), -30));
  const [endDate, setEndDate] = useState(getTodayWIB());
  const [category, setCategory] = useState<'all' | 'minuman' | 'snack' | 'makanan'>('all');

  const dataset = useQuery(api.reports.getExportDataset, {
    token,
    startDate,
    endDate,
    category: category === 'all' ? undefined : category,
  }) as ExportDataset | undefined;

  const totalWaste = (dataset?.wasteLogs ?? [])
    .filter((w) => w.status === 'approved')
    .reduce((s, w) => s + w.lossValue, 0);
  const totalSaved = (dataset?.promos ?? []).reduce((s, p) => s + p.savedValueTotal, 0);

  return (
    <AppShell
      title="Laporan & Ekspor"
      subtitle="Filter rentang tanggal & kategori bahan, lalu unduh laporan PDF atau Excel (.xlsx)"
      headerRight={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={!dataset}
            onClick={() => dataset && exportLaporanExcel(dataset, startDate, endDate)}
          >
            <Download className="w-4 h-4" />
            Excel (.xlsx)
          </Button>
          <Button
            variant="coffee"
            disabled={!dataset}
            onClick={() => dataset && exportLaporanPdf(dataset, startDate, endDate)}
          >
            <Download className="w-4 h-4" />
            PDF (.pdf)
          </Button>
        </div>
      }
    >
      {/* Filter Bar */}
      <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="laporan-start" className="block text-xs font-semibold text-[#6E5D50] mb-1">Dari Tanggal</label>
          <DatePicker id="laporan-start" value={startDate} onChange={setStartDate} />
        </div>
        <div>
          <label htmlFor="laporan-end" className="block text-xs font-semibold text-[#6E5D50] mb-1">Sampai Tanggal</label>
          <DatePicker id="laporan-end" value={endDate} onChange={setEndDate} />
        </div>
        <div>
          <label htmlFor="laporan-cat" className="block text-xs font-semibold text-[#6E5D50] mb-1">Kategori Bahan</label>
          <Select
            id="laporan-cat"
            value={category}
            onChange={(val) => setCategory(val as 'all' | 'minuman' | 'snack' | 'makanan')}
            options={[
              { value: 'all', label: 'Semua Kategori' },
              { value: 'minuman', label: 'Minuman' },
              { value: 'snack', label: 'Snack' },
              { value: 'makanan', label: 'Makanan' },
            ]}
          />
        </div>
      </div>

      {/* Ringkasan Cepat */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Total Mutasi FEFO</p>
          <p className="text-2xl font-bold tabular-nums mt-1">
            {dataset?.movements.length ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Waste Disetujui</p>
          <p className="text-2xl font-bold text-[#B3261E] tabular-nums mt-1">
            {formatRupiah(totalWaste)}
          </p>
        </div>
        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-4">
          <p className="text-xs font-semibold text-[#6E5D50]">Nilai Terselamatkan Promo</p>
          <p className="text-2xl font-bold text-[#2E7D32] tabular-nums mt-1">
            {formatRupiah(totalSaved)}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <Card headerTitle="Rekap Mutasi FEFO" bodyClassName="p-0">
          {dataset === undefined ? (
            <div className="p-8 text-center text-sm text-[#6E5D50]">Memuat rekap mutasi...</div>
          ) : dataset.movements.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6E5D50]">
              Tidak ada mutasi pada rentang tanggal ini.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E8DDD0] text-sm font-medium text-[#6E5D50]">
                      <th className="py-3.5 px-4 font-medium">Waktu</th>
                      <th className="py-3.5 px-4 font-medium">Batch &amp; Bahan</th>
                      <th className="py-3.5 px-4 font-medium">Tipe</th>
                      <th className="py-3.5 px-4 font-medium text-right">Qty</th>
                      <th className="py-3.5 px-4 font-medium text-right">Nilai</th>
                      <th className="py-3.5 px-4 font-medium">Pelaku</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DDD0] text-sm">
                    {dataset.movements.map((m, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-4 text-xs text-[#6E5D50] whitespace-nowrap">
                          {formatDateTimeID(m.createdAt)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#2B1D14]">{m.ingredientName}</p>
                          <p className="text-xs text-[#6E5D50] tabular-nums">{m.batchCode}</p>
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            tone={
                              m.type === 'waste'
                                ? 'critical'
                                : m.type === 'out_promo'
                                ? 'safe'
                                : m.type === 'opname_adjustment'
                                ? 'warning'
                                : 'neutral'
                            }
                          >
                            {m.type}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {m.qty > 0 ? '+' : ''}
                          {formatQty(m.qty, m.baseUnit)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-medium">
                          {formatRupiah(m.value)}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6E5D50]">{m.actorName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[#E8DDD0]">
                {dataset.movements.map((m, idx) => (
                  <div key={idx} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-[#2B1D14]">{m.ingredientName}</p>
                        <p className="text-xs text-[#6E5D50] tabular-nums">
                          {m.batchCode} · {m.actorName} · {formatDateTimeID(m.createdAt)}
                        </p>
                      </div>
                      <Badge
                        tone={
                          m.type === 'waste'
                            ? 'critical'
                            : m.type === 'out_promo'
                            ? 'safe'
                            : m.type === 'opname_adjustment'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {m.type}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums pt-1">
                      <span className="font-medium text-[#2B1D14]">
                        {m.qty > 0 ? '+' : ''}
                        {formatQty(m.qty, m.baseUnit)}
                      </span>
                      <span className="font-semibold text-[#4A2C17]">{formatRupiah(m.value)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
