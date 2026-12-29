# PRD.md — 88-FEFO v1.1 (Rekonsiliasi Final)

**Dokumen Acuan Resmi** hasil rekonsiliasi antara:
- PRD v1.0 Baseline Final
- User Flow Inventaris 88 Coffee
- Audit langsung desain Figma (`hRqH7MgM7RL57QmEFRL0O1`, Page 2)
- Keputusan `/grill-me`
- Foto menu asli **Kopi Kota Lama Banjoemas — 88 Coffee**

## 1. Tujuan Produk
Membantu UMKM **88 Coffee Kota Lama Banyumas** (pemilik: Mas Dwi Budi) mengelola bahan baku minuman, snack, dan makanan ringan secara real-time dengan:
1. **Otomatisasi FEFO** (*First Expired, First Out*) termasuk *auto-split* kemasan terbuka.
2. **Peringatan dini bahan kritis** (**H-3** `Chiller`, **H-7** `Dry Storage` & `Freezer`) yang terhubung ke generator **Paket Promo Bahan Kritis**.
3. **Pemantauan & audit Food Waste** terukur (dengan *pending hold* & *auto-rollback*), plus **Stock Opname ringan**.
4. **Visibilitas finansial Read-Only** untuk Owner beserta ekspor **PDF** dan **Excel (`.xlsx`)**.

## 2. Ruang Lingkup (Scope)

### In-Scope
- Autentikasi *Direct-to-Login* (`username` + `password/PIN`) untuk 3 role: `barista`, `supervisor`, `owner`.
- Master bahan baku 3 zona (`Dry Storage`, `Chiller`, `Freezer`), konversi satuan beli → satuan pakai (`gram`/`ml`/`butir`/`pcs`), `openShelfLifeDays`, dan `reorderPoint`.
- **Menu Pendamping ringan** (4–6 menu asli 88 Coffee + estimasi HPP & harga jual normal) untuk generator promo kritis.
- Pencatatan draf barang masuk oleh Barista (boleh mengisi harga beli nota, **tidak mengubah** harga master) → verifikasi Supervisor (`Sahkan`, `Koreksi & Sahkan`, `Tolak` wajib alasan).
- Snapshot `unitCost` per batch saat disahkan.
- `Auto-split` kemasan terbuka (`Tandai Dibuka`), peringatan lompat urutan FEFO, blokir batch kedaluwarsa.
- Generator paket promo kritis, batas harga minimum aman (`minSafePrice`), salin draf teks promosi, dan `Catat Terjual (+1)` dengan *toast Undo (5 detik)*.
- Food waste log harian dengan kategori wajib (`Storage` / `Preparation` / `Serving`), *pending hold*, dan verifikasi Supervisor.
- **Stock Opname ringan** (Supervisor input stok fisik → lihat selisih → wajib konfirmasi sebelum mengoreksi batch FEFO terawal; dicatat sebagai `opname_adjustment`).
- Dasbor eksekutif **Owner Read-Only** (3 halaman terpisah) dan ekspor **PDF / Excel (`.xlsx`)**.
- Antarmuka **100% responsif** (HP, tablet, desktop) + konfigurasi PWA dasar.

### Out-of-Scope
- Kasir penjualan reguler (POS), pembayaran pelanggan/QRIS, dan manajemen antrean pesanan.
- Resep penuh gram-per-gram untuk seluruh varian menu.
- Perangkat keras eksternal (*thermal barcode printer / barcode scanner*).
- Akuntansi laba rugi menyeluruh, penggajian, dan penjadwalan shift.

## 3. Arsitektur Peran (3-Role RBAC)

| Role | Aktor | Akses | Tanggung Jawab Utama |
| :--- | :--- | :--- | :--- |
| `barista` | Staf Operasional Shift | Baca & Tulis Terbatas | Ambil stok FEFO, `Tandai Dibuka`, catat draf belanja masuk (+ harga nota), input food waste, tekan `Catat Terjual (+1)`. |
| `supervisor` | Kepala Barista / Supervisor | Kelola Penuh (Full CRUD) | Kelola master bahan & Menu Pendamping, verifikasi barang masuk (`Sahkan`/`Koreksi`/`Tolak`), setujui promo, verifikasi waste, Stock Opname ringan, kelola akun Barista, ekspor rekap. |
| `owner` | Pemilik Usaha (Mas Dwi Budi) | **Read-Only** | Pantau valuasi aset aktif, potensi kerugian belum tercatat, efektivitas promo, tren waste, monitoring batch/promo, dan unduh laporan PDF/Excel. |

## 4. Aturan Bisnis (`BR-01` s.d. `BR-08`)

1. **`BR-01` — Kedaluwarsa Efektif & Auto-Split Kemasan Terbuka**
   - `effectiveExpiryDate = min(packageExpiryDate, openedAt + openShelfLifeDays)`
   - Pada batch multi-kemasan (misal 6 karton susu @ `1.000 ml`), klik `Tandai Dibuka` memecah `1` kemasan menjadi sub-batch baru `isOpened: true`, sementara `5` kemasan tetap `isOpened: false`.
   - Tombol `Tandai Dibuka` otomatis disembunyikan/dinonaktifkan pada batch yang sudah berstatus `isOpened: true`.
2. **`BR-02` — Prioritas FEFO & Peringatan Lompat Urutan**
   - Daftar pengambilan diurutkan berdasarkan `effectiveExpiryDate ASC`.
   - Memilih batch yang lebih jauh kedaluwarsanya saat batch teratas masih aktif memicu dialog konfirmasi (*"Pakai batch ini dulu"* vs *"Tetap pakai pilihan saya"*). Pilihan lompat tercatat di `notes` mutasi.
3. **`BR-03` — Pemblokiran Otomatis Batch Kedaluwarsa**
   - Jika `effectiveExpiryDate < today`, status menjadi `expired`.
   - Tombol `Pakai` dinonaktifkan dan diganti pintasan `Pindahkan ke Food Waste Log` (form otomatis terisi batch & kategori `Storage`).
4. **`BR-04` — Pemisahan Valuasi Aset Kedaluwarsa (Owner)**
   - Nilai rupiah batch `expired` otomatis dikeluarkan dari KPI **Valuasi Aset Aktif** dan dipindahkan ke **Potensi Kerugian Belum Tercatat** hingga laporan waste terkait disetujui Supervisor.
5. **`BR-05` — Generator Promo Bahan Kritis & Batas Harga Minimum Aman**
   - Bahan kritis (**H-3** `Chiller`, **H-7** `Dry Storage` & `Freezer`) dipasangkan dengan item dari `companion_menus`.
   - `minSafePrice = (criticalQtyPerPack × batch.unitCost) + companionMenu.estimatedCost`
   - Harga promo wajib `>= minSafePrice` dan idealnya `< harga jual normal gabungan`.
6. **`BR-06` — Auto-Split FEFO & Auto-Close Promo Terjual**
   - Tombol `Catat Terjual (+1)` memotong batch kritis sesuai takaran paket, mencatat `savedValueTotal`, dan menyediakan *toast Undo* selama **5 detik**.
   - Jika sisa batch kritis `< criticalQtyPerPack`, kekurangan diambil dari batch FEFO berikutnya lalu promo otomatis ditutup (`status: "closed"`).
7. **`BR-07` — Pending Hold & Auto-Rollback Verifikasi Waste**
   - Input waste Barista memindahkan kuantitas ke `reservedWasteQty` (mengurangi `availableQty`).
   - Disetujui Supervisor → pemotongan permanen (`reservedWasteQty` dikurangi, `waste_logs.status = "approved"`, catat `stock_movements.type = "waste"`).
   - Ditolak Supervisor (**wajib** isi `rejectionReason`) → kuantitas otomatis dikembalikan ke `availableQty` (*auto-rollback*).
8. **`BR-08` — Stock Opname Ringan & Snapshot `unitCost`**
   - Setiap batch yang disahkan Supervisor menyimpan snapshot `unitCost = hargaBeliNota / conversionQty` (mengubah harga nota saat input barang masuk tidak mengubah harga master).
   - Selisih `Stock Opname` wajib dikonfirmasi Supervisor sebelum mengubah stok: selisih kurang memotong batch FEFO aktif paling awal (atau pilihan manual), dicatat sebagai `opname_adjustment` (terpisah dari metrik *Food Waste*).

## 5. Peta 11 Halaman Aplikasi

| No | Route | Role | Fitur Utama |
| :-: | :--- | :--- | :--- |
| 01 | `/` | Semua | Direct-to-Login (`username` + `password/PIN`), auto-redirect sesuai role. |
| 02 | `/barista/fefo` | Barista | Filter zona, tabel/kartu batch urut FEFO, `Tandai Dibuka`, `Pakai`, blokir `expired`, modal `+ Barang Masuk` (boleh isi harga nota). |
| 03 | `/barista/waste` | Barista | Form input waste (batch, qty, kategori wajib `Storage`/`Preparation`/`Serving`, catatan, estimasi rugi), *pre-filled* dari batch expired, riwayat shift hari ini. |
| 04 | `/barista/promo` | Barista | Kartu paket promo aktif, sisa porsi kritis, `Catat Terjual (+1)` + *toast Undo (5 detik)*. |
| 05 | `/supervisor/dashboard` | Supervisor | KPI alarm H-3/H-7, stok menipis, antrean verifikasi barang masuk (modal: `Sahkan` / `Koreksi & Sahkan` / `Tolak`), waste hari ini. |
| 06 | `/supervisor/inventaris` | Supervisor | Tab **Katalog Bahan** (CRUD termasuk `openShelfLifeDays`) & Tab **Manajemen Batch** (riwayat mutasi & input batch langsung). |
| 07 | `/supervisor/promo` | Supervisor | Generator paket promo kritis, kalkulasi `minSafePrice`, aktif/nonaktif promo, tombol **`Salin Draf Promo`** untuk WA/IG, dan kelola **Menu Pendamping**. |
| 08 | `/supervisor/audit` | Supervisor | Tab **Verifikasi Waste** (Terima/Tolak wajib alasan + Ekspor), Tab **Stock Opname Ringan** (konfirmasi koreksi), Tab **Akun Staf** (CRUD Barista). |
| 09 | `/owner/dashboard` | Owner (RO) | 4 KPI terpisah (`BR-04`), grafik tren waste harian/mingguan, distribusi aset per zona. |
| 10 | `/owner/monitoring` | Owner (RO) | Tab **Stok & Batch** (aktif, kritis, kedaluwarsa) & Tab **Promo** (aktif & riwayat selesai). Tanpa tombol ubah/hapus. |
| 11 | `/owner/laporan` | Owner (RO) | Filter rentang tanggal & kategori, rekap mutasi FEFO, penyelamatan promo, rincian waste, dan tombol **Ekspor PDF & Excel (`.xlsx`)**. |
