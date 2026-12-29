# TASKS.md — Roadmap Implementasi & Checklist UAT

## Fase 1 — Fondasi Proyek & Design System
- [ ] Inisialisasi `React + Vite + TypeScript + Tailwind CSS` di root repo
- [ ] Pasang dependensi: `convex`, `react-router-dom`, `lucide-react`, `recharts`, `xlsx`, `jspdf`, `jspdf-autotable`
- [ ] Terapkan design token warna & tipografi dari [DESIGN.md](./DESIGN.md) di `src/index.css`
- [ ] Buat komponen UI dasar (`Button`, `Badge`, `Card`, `Modal`, `ToastUndo`, `EmptyState`)
- [ ] Buat `AppShell` **100% responsif** (Sidebar desktop + BottomNav mobile)

## Fase 2 — Backend Convex & Seed Data
- [ ] Definisikan 8 tabel di `convex/schema.ts` sesuai [DATABASE.md](./DATABASE.md)
- [ ] Buat helper `convex/lib/fefo.ts` (zona waktu `Asia/Jakarta`, H-3/H-7, `effectiveExpiryDate`)
- [ ] Implementasi `auth.ts`, `ingredients.ts`, `batches.ts`, `waste.ts`, `promos.ts`, `opname.ts`, `reports.ts`
- [ ] Implementasi `convex/seed.ts` sesuai [SEED_DATA.md](./SEED_DATA.md) (3 akun demo + menu asli 88 Coffee)

## Fase 3 — Implementasi 11 Halaman
- [ ] `01` `/` — `LoginPage` (*Direct-to-Login*, auto-redirect sesuai role)
- [ ] `02` `/barista/fefo` — daftar urut FEFO, filter zona, `Tandai Dibuka` (*auto-split*), `Pakai` (peringatan lompat urutan + *toast Undo 5s*), blokir `expired`, modal `+ Barang Masuk` (+ harga nota)
- [ ] `03` `/barista/waste` — form input waste kategori wajib, *pre-filled* dari batch expired, riwayat shift
- [ ] `04` `/barista/promo` — kartu promo aktif, sisa stok kritis, `Catat Terjual (+1)` + *toast Undo 5s*
- [ ] `05` `/supervisor/dashboard` — KPI alarm H-3/H-7, stok menipis, antrean verifikasi barang masuk (`Sahkan` / `Koreksi & Sahkan` / `Tolak` wajib alasan)
- [ ] `06` `/supervisor/inventaris` — Tab Katalog Bahan (CRUD + `openShelfLifeDays`) & Tab Manajemen Batch
- [ ] `07` `/supervisor/promo` — Generator promo kritis, `minSafePrice`, `Salin Draf Promo`, dan CRUD **Menu Pendamping**
- [ ] `08` `/supervisor/audit` — Tab Verifikasi Waste (`Terima` / `Tolak` wajib alasan + *auto-rollback*), Tab **Stock Opname Ringan** (konfirmasi sebelum koreksi), Tab Akun Staf, tombol ekspor
- [ ] `09` `/owner/dashboard` — 4 KPI terpisah (`BR-04`), grafik tren waste, distribusi aset per zona
- [ ] `10` `/owner/monitoring` — Tab Stok & Batch + Tab Promo (**Read-Only** total)
- [ ] `11` `/owner/laporan` — filter tanggal & kategori, rekap mutasi/waste/promo, **Ekspor PDF & Excel (`.xlsx`)**

## Fase 4 — PWA, QA Responsif, & UAT
- [ ] Tambahkan `public/manifest.json` + service worker dasar
- [ ] Verifikasi responsivitas di `375px` (HP), `768px` (tablet), dan `1440px` (desktop)
- [ ] Jalankan `npm run build` bebas error TypeScript / bundling

## Kriteria UAT (User Acceptance Test)
1. **Barista:**
   - Berhasil memicu *auto-split* `Susu UHT` via `Tandai Dibuka` (tombol nonaktif pada sub-batch `Terbuka`).
   - Menerima peringatan saat melompati urutan FEFO (`BR-02`).
   - Batch `Gula Jawa Cair` kedaluwarsa terkunci dan dialihkan ke `/barista/waste` (`BR-03`).
   - Berhasil mencatat `Catat Terjual (+1)` dan membatalkan lewat *toast Undo (5 detik)*.
2. **Supervisor:**
   - Berhasil mengoreksi & mengesahkan draf barang masuk (`unitCost` snapshot tersimpan tanpa mengubah master).
   - Berhasil menyetujui promo di atas `minSafePrice` dan menyalin draf teks promosi.
   - Berhasil menolak laporan waste fiktif dengan alasan wajib hingga saldo kembali (*auto-rollback*).
   - Berhasil melakukan Stock Opname ringan (koreksi hanya terjadi setelah konfirmasi, dicatat sebagai `opname_adjustment`).
3. **Owner (Mas Dwi Budi):**
   - Tidak ada satu pun tombol tambah/ubah/hapus di 3 halaman `/owner/*`.
   - Nilai `Gula Jawa Cair` kedaluwarsa masuk ke *Potensi Kerugian Belum Tercatat*, bukan *Valuasi Aset Aktif* (`BR-04`).
   - Berhasil mengunduh laporan **PDF** dan **Excel (`.xlsx`)**.
