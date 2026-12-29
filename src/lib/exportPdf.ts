import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTimeID, formatRupiah } from './format';
import type { ExportDataset } from './exportExcel';

export function exportLaporanPdf(
  dataset: ExportDataset,
  startDate: string,
  endDate: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header brand 88 Coffee
  doc.setFillColor(74, 44, 23); // #4A2C17
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('88-FEFO — 88 Coffee Kota Lama Banyumas', 14, 12);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Laporan Inventaris FEFO, Food Waste & Promo Kritis (${startDate} s.d. ${endDate})`, 14, 19);

  const totalWaste = dataset.wasteLogs
    .filter((w) => w.status === 'approved')
    .reduce((s, w) => s + w.lossValue, 0);
  const totalSaved = dataset.promos.reduce((s, p) => s + p.savedValueTotal, 0);

  doc.setTextColor(43, 29, 20);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Ringkasan Periode', 14, 35);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Total Mutasi FEFO: ${dataset.movements.length}`, 14, 41);
  doc.text(`Total Kerugian Waste Disetujui: ${formatRupiah(totalWaste)}`, 75, 41);
  doc.text(`Nilai Terselamatkan Promo: ${formatRupiah(totalSaved)}`, 14, 47);

  autoTable(doc, {
    startY: 53,
    head: [['Waktu', 'Batch', 'Bahan', 'Kategori', 'Qty', 'Rugi (Rp)', 'Status']],
    body: dataset.wasteLogs.map((w) => [
      formatDateTimeID(w.createdAt),
      w.batchCode,
      w.ingredientName,
      w.reasonCategory,
      `${w.qty} ${w.baseUnit}`,
      formatRupiah(w.lossValue),
      w.status,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [74, 44, 23] },
    margin: { left: 14, right: 14 },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 90;

  autoTable(doc, {
    startY: lastY + 8,
    head: [['Paket Promo', 'Bahan Kritis', 'Normal', 'Promo', 'Terjual', 'Terselamatkan', 'Status']],
    body: dataset.promos.map((p) => [
      p.title,
      p.ingredientName,
      formatRupiah(p.normalPrice),
      formatRupiah(p.promoPrice),
      String(p.soldCount),
      formatRupiah(p.savedValueTotal),
      p.status,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [150, 89, 31] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`88-FEFO-Laporan-${startDate}-sd-${endDate}.pdf`);
}
