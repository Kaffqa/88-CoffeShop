import * as XLSX from 'xlsx';
import { formatDateTimeID, formatRupiah } from './format';

export interface ExportDataset {
  movements: Array<{
    createdAt: number;
    batchCode: string;
    ingredientName: string;
    category: string;
    type: string;
    qty: number;
    baseUnit: string;
    value: number;
    actorName: string;
    notes: string;
  }>;
  wasteLogs: Array<{
    createdAt: number;
    batchCode: string;
    ingredientName: string;
    qty: number;
    baseUnit: string;
    lossValue: number;
    reasonCategory: string;
    status: string;
    notes: string;
    reporterName: string;
    rejectionReason: string;
  }>;
  promos: Array<{
    title: string;
    ingredientName: string;
    normalPrice: number;
    minSafePrice: number;
    promoPrice: number;
    soldCount: number;
    savedValueTotal: number;
    status: string;
  }>;
}

export function exportLaporanExcel(
  dataset: ExportDataset,
  startDate: string,
  endDate: string
) {
  const wb = XLSX.utils.book_new();

  const totalWasteApproved = dataset.wasteLogs
    .filter((w) => w.status === 'approved')
    .reduce((s, w) => s + w.lossValue, 0);
  const totalPromoSaved = dataset.promos.reduce((s, p) => s + p.savedValueTotal, 0);

  const summaryRows = [
    ['LAPORAN 88-FEFO — 88 COFFEE KOTA LAMA BANYUMAS'],
    ['Periode', `${startDate} s.d. ${endDate}`],
    ['Total Mutasi Tercatat', dataset.movements.length],
    ['Total Kerugian Waste Disetujui', formatRupiah(totalWasteApproved)],
    ['Total Nilai Terselamatkan Promo', formatRupiah(totalPromoSaved)],
    ['Jumlah Paket Promo', dataset.promos.length],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  const wsMovements = XLSX.utils.json_to_sheet(
    dataset.movements.map((m) => ({
      Waktu: formatDateTimeID(m.createdAt),
      'Kode Batch': m.batchCode,
      Bahan: m.ingredientName,
      Kategori: m.category,
      Jenis: m.type,
      Qty: `${m.qty} ${m.baseUnit}`,
      Nilai: m.value,
      Pelaku: m.actorName,
      Catatan: m.notes,
    }))
  );
  XLSX.utils.book_append_sheet(wb, wsMovements, 'Mutasi FEFO');

  const wsWaste = XLSX.utils.json_to_sheet(
    dataset.wasteLogs.map((w) => ({
      Waktu: formatDateTimeID(w.createdAt),
      'Kode Batch': w.batchCode,
      Bahan: w.ingredientName,
      Qty: `${w.qty} ${w.baseUnit}`,
      Kategori: w.reasonCategory,
      'Kerugian (Rp)': w.lossValue,
      Status: w.status,
      Pelapor: w.reporterName,
      Catatan: w.notes,
      'Alasan Penolakan': w.rejectionReason,
    }))
  );
  XLSX.utils.book_append_sheet(wb, wsWaste, 'Food Waste');

  const wsPromo = XLSX.utils.json_to_sheet(
    dataset.promos.map((p) => ({
      'Nama Paket': p.title,
      'Bahan Kritis': p.ingredientName,
      'Harga Normal (Rp)': p.normalPrice,
      'Batas Min Aman (Rp)': p.minSafePrice,
      'Harga Promo (Rp)': p.promoPrice,
      Terjual: p.soldCount,
      'Nilai Terselamatkan (Rp)': p.savedValueTotal,
      Status: p.status,
    }))
  );
  XLSX.utils.book_append_sheet(wb, wsPromo, 'Promo Kritis');

  XLSX.writeFile(wb, `88-FEFO-Laporan-${startDate}-sd-${endDate}.xlsx`);
}
