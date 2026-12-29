# DESIGN.md — Design System 88-FEFO

Diekstrak langsung dari file Figma **`hRqH7MgM7RL57QmEFRL0O1` (Page 2 / Section `Tugas MPTIK`)** dan disesuaikan untuk kebutuhan **100% responsif** (mobile, tablet, desktop) serta gap dari PRD v1.1.

## 1. Identitas Visual & Palet Warna (Resmi dari Swatch Figma)

### Warna Merek
| Token | Nama | Hex | Penggunaan |
| :--- | :--- | :--- | :--- |
| `--color-coffee-dark` | Cokelat kopi | `#4A2C17` | Header, navigasi, bar atas kartu/panel. |
| `--color-caramel` | Karamel | `#96591F` | Tombol utama (`Masuk`, `Pakai batch ini`, `Simpan`, `Sahkan Ke Stok`, `Aktifkan Promo`). |

### Warna Netral
| Token | Nama | Hex | Penggunaan |
| :--- | :--- | :--- | :--- |
| `--color-cream` | Krem | `#FAF6F0` | Latar halaman utama (*app background*). |
| `--color-white` | Putih | `#FFFFFF` | Kartu, form, tabel, modal. |
| `--color-border` | Garis | `#E8DDD0` | Batas, border input/kartu, pemisah tabel. |
| `--color-text-primary` | Teks utama | `#2B1D14` | Judul, isi utama, angka KPI. |
| `--color-text-secondary` | Teks sekunder | `#6E5D50` | Keterangan, label meta, subtitle batch. |

### Warna Status (Wajib Konsisten di Semua Role)
| Token | Status | Hex | Penggunaan |
| :--- | :--- | :--- | :--- |
| `--color-status-critical` | Kritis | `#B3261E` | Kedaluwarsa dekat (`Kritis H-2` / `H-3`), `KEDALUWARSA`, `Tolak`, `Ditolak`, tombol `Keluar`, nilai kerugian waste. |
| `--color-status-warning` | Waspada | `#F2B632` | Stok menipis (`reorderPoint`), `Menunggu Verifikasi`, peringatan lompat urutan FEFO. |
| `--color-status-safe` | Aman | `#2E7D32` | Kondisi baik (`Aman`), `Diterima`, `Sesuai`, `Aktif`, indikator harga promo di atas `minSafePrice`. |

> **Kontras Aksesibilitas:** Teks putih di atas `#4A2C17`, `#96591F`, `#B3261E`, dan `#2E7D32` terbaca kontras jelas. Untuk badge kuning **`#F2B632` (Waspada)**, gunakan teks gelap **`#2B1D14`** (bukan putih).

> **Catatan Konsistensi Mockup Lama:** Beberapa frame awal di Figma masih memakai `#653419` / `#FAFAFA` / `#FCFCFC`. Saat implementasi kode & perapian Figma, **utamakan token resmi di atas** (`#4A2C17`, `#96591F`, `#FAF6F0`, `#FFFFFF`, `#E8DDD0`, `#2B1D14`, `#6E5D50`).

## 2. Tipografi & Bentuk
- **Font Family (Tunggal / Wajib):** **`Plus Jakarta Sans`** untuk seluruh teks di aplikasi (heading, body, tombol, tabel, badge, angka KPI). Tidak mencampur dengan font lain.
- **Angka:** Gunakan `tabular-nums` untuk semua harga rupiah, stok `ml`/`gr`, dan kode tanggal agar kolom tabel sejajar rapi.
- **Hierarchy:**
  - Judul Halaman: `24px–28px`, Bold (`#2B1D14`)
  - Header Bar Kartu / Modal: `16px–18px`, SemiBold (putih di atas `#4A2C17` atau `#2B1D14` di atas `#FFFFFF`)
  - Angka KPI: `24px–32px`, Bold (`#2B1D14`)
  - Body / Tabel: `14px`, Regular/Medium (`#2B1D14`)
  - Keterangan / Meta: `12px–13px`, Regular/Medium (`#6E5D50`)
  - Badge: `12px`, SemiBold
- **Radius:**
  - Kartu & Modal: `12px–16px`
  - Input & Tombol: `8px–10px`
  - Badge / Filter Pill: `9999px` (pill) atau `6px` (status tag seperti `Kritis H-2`)

## 3. Tata Letak Responsif (Wajib 100%)

| Breakpoint | Navigasi | Tabel Data | Modal / Form |
| :--- | :--- | :--- | :--- |
| **Desktop (`≥1024px`)** | Sidebar kiri tetap (`240px`) + area konten utama | Tabel penuh dengan aksi sejajar kanan | Centered modal (`max-w-lg` / `max-w-2xl`) |
| **Tablet (`768px–1023px`)** | Sidebar ringkas / collapsible drawer | Tabel compact (kolom sekunder bisa di-stack) | Centered modal |
| **Mobile (`<768px`)** | *Bottom navigation bar* (maks. 4 item + ikon) + header tipis | **Berubah menjadi *card list*** (1 kartu = 1 batch/item, tanpa scroll horizontal) | Bottom sheet / full-width modal ramah jempol (`min-h-[44px]` per tombol) |

## 4. Pemetaan & Penyempurnaan dari Figma

### Elemen yang Dipertahankan dari Figma
- Halaman **Login (`7:17`)**: *split layout* foto biji kopi (kiri di desktop, banner ringkas di mobile) + form login bersih (kanan).
- Filter zona penyimpanan berbentuk pill (`Semua`, `Chiller`, `Freezer`, `Dry Storage`).
- Modal peringatan lompat urutan FEFO (`7:1243`): perbandingan jelas **Disarankan** vs **Tidak disarankan**.
- Quick-preset takaran pemakaian (`250`, `500`, `1.000`, `3.000`) pada modal *Pakai Bahan* (`7:1644`).

### Elemen Baru yang Wajib Ada (Gap Figma)
1. **3 Halaman Owner Read-Only** (`/owner/dashboard`, `/owner/monitoring`, `/owner/laporan`) — dipisah tegas dari tampilan Supervisor.
2. **Tombol `Tandai Dibuka`** + badge `Terbuka` / `Tersegel` pada `/barista/fefo`.
3. **State baris `KEDALUWARSA`** (`#B3261E`): tombol `Pakai` nonaktif, diganti pintasan **`Pindahkan ke Food Waste Log`**.
4. **Dropdown kategori wajib Waste** (`Storage` / `Preparation` / `Serving`) di `/barista/waste`.
5. **Modal wajib alasan penolakan** saat Supervisor menekan `Tolak` di *Verifikasi Waste* maupun *Verifikasi Barang Masuk*, plus tombol **`Koreksi & Sahkan`**.
6. **Field `Masa Simpan Setelah Dibuka (hari)`** di form *Tambah/Ubah Bahan*.
7. **Tab `Menu Pendamping`** (CRUD 4–6 menu asli) + tombol **`Salin Draf Promo`** di `/supervisor/promo`.
8. **Tombol Ekspor `PDF` & `Excel (.xlsx)`** di `/supervisor/audit` dan `/owner/laporan`.
9. **Toast Undo (5 detik)** setelah aksi `Pakai` dan `Catat Terjual (+1)`.

### Koreksi Data Dummy dari Figma
- `7:181`: Perbaiki typo `"Chilller"` → `"Chiller"`.
- `7:615`: Perbaiki kode batch & harga promo (gunakan data asli dari [SEED_DATA.md](./SEED_DATA.md), bukan `Rp 37.000`).
- `7:932`: Hapus kolom nyasar `"Pelapor"` dari tabel *Akun Staf*.
- `7:1243` & `7:1644`: Konsistenkan tanggal kedaluwarsa (`5 Jan 2027`) dan label `Kritis H-2` antara tabel dan modal.
