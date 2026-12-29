# AGENTS.md — 88-FEFO (88 Coffee Kota Lama Banyumas)

Panduan kerja resmi untuk AI coding agent saat mengembangkan, meninjau, atau memodifikasi repository ini.

## 1. Konteks Proyek
- **Produk:** 88-FEFO — Sistem Informasi Inventaris Bahan Baku FEFO, Pemantauan Food Waste, dan Rekomendasi Paket Promo Bahan Kritis.
- **Mitra:** UMKM 88 Coffee Kota Lama Banyumas (Jl. Mruyung, Sudagaran, Kec. Banyumas).
- **Platform:** Web PWA **100% responsif** (HP, tablet, desktop) dengan alur **Direct-to-Login** (tanpa landing page publik).

## 2. Tech Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS (PWA)
- **Backend & Realtime DB:** Convex
- **Ekspor Client-Side:** `xlsx` (SheetJS) & `jspdf` (+ `jspdf-autotable`)
- **Ikon & Chart:** `lucide-react` & `recharts` (atau library chart ringan setara)

## 3. Peta Dokumen Sumber Kebenaran
Sebelum mengubah kode atau desain, baca dokumen terkait:
1. [PRD.md](./PRD.md) — Ruang lingkup, 3 role RBAC, 11 route, dan aturan bisnis (`BR-01` s.d. `BR-08`).
2. [DESIGN.md](./DESIGN.md) — Palet warna dari Figma, tipografi, komponen, dan pola responsif.
3. [ARCHITECTURE.md](./ARCHITECTURE.md) — Struktur folder, routing, autentikasi/RBAC, PWA, dan ekspor.
4. [DATABASE.md](./DATABASE.md) — Skema tabel Convex, index, enum status, dan aturan mutasi atomik.
5. [SEED_DATA.md](./SEED_DATA.md) — Data nyata dari foto menu 88 Coffee & akun demo.
6. [TASKS.md](./TASKS.md) — Roadmap implementasi bertahap & checklist UAT.

## 4. Aturan Wajib (Non-Negotiable)
- **Bahasa UI:** Bahasa Indonesia yang ringkas, jelas, dan cocok untuk operasional kedai kopi.
- **RBAC ketat:**
  - `barista` hanya boleh mengakses `/barista/*` (tidak boleh mengubah master bahan atau memverifikasi).
  - `supervisor` memiliki kontrol operasional penuh di `/supervisor/*`.
  - `owner` **wajib Read-Only** di `/owner/*` — tidak boleh ada tombol tambah/ubah/hapus data (hanya filter & ekspor PDF/Excel).
- **Harga Pokok (`unitCost`):** Gunakan **snapshot `unitCost` per batch** saat barang masuk disahkan Supervisor. Jangan menghitung ulang nilai *waste* atau valuasi historis dari harga master terbaru.
- **Koreksi `Stock Opname`:** Tidak pernah *auto-overwrite*. Harus melewati konfirmasi Supervisor, memotong batch FEFO aktif paling awal untuk selisih kurang, dan dicatat ke `stock_movements` dengan tipe `opname_adjustment` (terpisah dari `waste`).
- **Auto-Split (`BR-01`):** `effectiveExpiryDate = min(packageExpiryDate, openedAt + openShelfLifeDays)`. Sembunyikan/nonaktifkan tombol `Tandai Dibuka` pada batch yang sudah berstatus `isOpened === true`.
- **Expired Lock (`BR-03`):** Batch dengan `effectiveExpiryDate < today` otomatis tidak bisa dipakai; tombol `Pakai` diganti pintasan `Pindahkan ke Food Waste Log`.
- **Pending Hold Waste (`BR-07`):** Input waste Barista menahan stok (`reservedWasteQty`). Penolakan Supervisor **wajib** menyertakan alasan (`rejectionReason`) dan otomatis mengembalikan stok (*auto-rollback*).
- **Responsif 100%:** Setiap halaman wajib nyaman di `375px` (mobile), `768px` (tablet), dan `1440px` (desktop). Hindari horizontal overflow; gunakan *bottom nav* / drawer di mobile dan ubah tabel padat menjadi *card list* di layar kecil.

## 5. Gaya Kode & Standar Kualitas
- Gunakan komponen modular kecil dan hindari duplikasi logika kalkulasi tanggal/HPP (taruh di `src/lib/` dan `convex/lib/`).
- Validasi semua input angka (`qty > 0`, harga promo `>= minSafePrice`, alasan tolak tidak kosong) baik di UI maupun di Convex mutation.
- Jangan meninggalkan tombol palsu, placeholder `TODO` yang terlihat user, atau data harga dummy yang bertentangan dengan `SEED_DATA.md`.
- Setelah selesai membuat perubahan kode, jalankan pengecekan build & typecheck (`npm run build`).

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
