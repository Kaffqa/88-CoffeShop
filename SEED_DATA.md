# SEED_DATA.md — Data Awal Realistis (Menu Asli 88 Coffee)

Disusun langsung dari **foto menu asli Kopi Kota Lama Banjoemas — 88 Coffee** agar demo, pengujian UAT, dan laporan MPTIK menampilkan harga & bahan yang realistis.

## 1. Akun Demo Uji Coba (3 Role)

| Role | Nama | Username | Password / PIN |
| :--- | :--- | :--- | :--- |
| `barista` | Rina Sarahwati | `rina.barista` | `1234` |
| `supervisor` | Budi Prasetyo | `budi.supervisor` | `1234` |
| `owner` | Mas Dwi Budi | `dwi.owner` | `1234` |

*(Sertakan tombol/hint akun demo yang rapi di halaman Login hanya untuk mode pengembangan/demo.)*

## 2. Master Bahan Baku (`ingredients` — 3 Zona)

### Zona `Chiller` (Alarm Kritis **H-3**)
| Bahan | Prefix | Kategori | Satuan Beli & Isi | Harga Beli Ref. | HPP Satuan | ROP | Masa Buka |
| :--- | :---: | :---: | :--- | ---: | ---: | ---: | :---: |
| Susu UHT Full Cream | `SSU` | `minuman` | Karton (`1.000 ml`) | Rp 18.000 | Rp 18 / ml | `5.000 ml` | `4 hari` |
| Gula Jawa Cair (Banyu Kolam) | `GJC` | `minuman` | Botol (`1.000 ml`) | Rp 35.000 | Rp 35 / ml | `1.500 ml` | `7 hari` |
| Telur Ayam | `TLR` | `makanan` | Tray (`10 butir`) | Rp 19.000 | Rp 1.900 / butir | `10 butir` | `14 hari` |

### Zona `Freezer` (Alarm Kritis **H-7**)
| Bahan | Prefix | Kategori | Satuan Beli & Isi | Harga Beli Ref. | HPP Satuan | ROP | Masa Buka |
| :--- | :---: | :---: | :--- | ---: | ---: | ---: | :---: |
| Kentang Goreng Beku | `KTG` | `snack` | Pack (`1.000 g`) | Rp 24.000 | Rp 24 / g | `1.000 g` | `14 hari` |
| Nugget Ayam | `NGT` | `snack` | Pack (`500 g`) | Rp 22.000 | Rp 44 / g | `500 g` | `14 hari` |
| Sosis Ayam | `SOS` | `snack` | Pack (`500 g`) | Rp 20.000 | Rp 40 / g | `500 g` | `14 hari` |
| Risol Beku | `RSL` | `snack` | Pack (`10 pcs`) | Rp 25.000 | Rp 2.500 / pcs | `10 pcs` | `7 hari` |
| Ayam Katsu / Pok Pok | `KTS` | `makanan` | Pack (`500 g`) | Rp 32.000 | Rp 64 / g | `500 g` | `7 hari` |

### Zona `Dry Storage` (Alarm Kritis **H-7**)
| Bahan | Prefix | Kategori | Satuan Beli & Isi | Harga Beli Ref. | HPP Satuan | ROP | Masa Buka |
| :--- | :---: | :---: | :--- | ---: | ---: | ---: | :---: |
| Biji Kopi House Blend | `KPI` | `minuman` | Pack (`1.000 g`) | Rp 140.000 | Rp 140 / g | `1.000 g` | `30 hari` |
| Sirup Vanilla | `SVL` | `minuman` | Botol (`750 ml`) | Rp 60.000 | Rp 80 / ml | `750 ml` | `45 hari` |
| Sirup Hazelnut / Caramel / Butterscotch | `SHZ` | `minuman` | Botol (`750 ml`) | Rp 65.000 | Rp 87 / ml | `500 ml` | `45 hari` |
| Bubuk Matcha | `MTC` | `minuman` | Pack (`500 g`) | Rp 65.000 | Rp 130 / g | `500 g` | `30 hari` |
| Bubuk Red Velvet / Taro / Thai Tea | `RVD` | `minuman` | Pack (`500 g`) | Rp 55.000 | Rp 110 / g | `500 g` | `30 hari` |
| Mie Instan (Rebus/Goreng) | `MIE` | `makanan` | Dus (`40 pcs`) | Rp 120.000 | Rp 3.000 / pcs | `20 pcs` | `90 hari` |

## 3. Referensi Menu Pendamping (`companion_menus` — Harga Asli Foto Menu)

> Semua harga jual diambil langsung dari **foto menu 88 Coffee Kota Lama Banyumas**.

| Menu | Kelompok | Harga Jual Normal | Estimasi HPP |
| :--- | :--- | ---: | ---: |
| Banyu Kolam (Hot/Ice) | `coffee` | **Rp 8.000** | Rp 3.500 |
| Americano (Hot/Ice) | `coffee` | **Rp 8.000** | Rp 3.000 |
| Ice Coffee Palm Sugar (Normal) | `ice_coffee` | **Rp 16.000** | Rp 6.500 |
| Coffee Latte (Normal) | `ice_coffee` | **Rp 16.000** | Rp 6.500 |
| Milkbase Matcha (Normal) | `milkbase` | **Rp 16.000** | Rp 7.000 |
| Kentang Goreng | `snack` | **Rp 10.000** | Rp 4.000 |

## 4. Contoh Skenario Paket Promo Kritis yang Realistis

1. **Ice Coffee Palm Sugar + Kentang Goreng** *(bahan kritis: Kentang Goreng `KTG` — 150 g)*
   - HPP bahan kritis: `150 × Rp 24 = Rp 3.600`
   - HPP menu pendamping (`Ice Coffee Palm Sugar`): `Rp 6.500`
   - **`minSafePrice`**: `Rp 10.100`
   - Harga normal gabungan: `Rp 16.000 + Rp 10.000 =` **`Rp 26.000`**
   - **Harga Promo**: **`Rp 20.000`** *(hemat Rp 6.000 / 23%, margin aman di atas HPP)*

2. **Banyu Kolam + Kentang Goreng** *(alternatif hemat)*
   - Harga normal gabungan: `Rp 8.000 + Rp 10.000 =` **`Rp 18.000`**
   - **`minSafePrice`**: `Rp 3.600 + Rp 3.500 = Rp 7.100`
   - **Harga Promo**: **`Rp 15.000`** *(hemat Rp 3.000 / 17%)*

## 5. Skenario Batch & Transaksi Awal (Demo Langsung Terlihat Hidup)
- **Batch Kritis `Chiller` (H-2):** `Susu UHT` (`isOpened: true`, sisa `3.000 ml`) + 1 batch tersegel aman (`5.000 ml`).
- **Batch Kritis `Freezer` (H-5):** `Kentang Goreng` (`1.500 g`) — terhubung ke 1 promo aktif.
- **Batch `KEDALUWARSA` (H+2 lewat):** `Gula Jawa Cair` (`300 ml`) — untuk langsung menguji blokir `BR-03` dan pemisahan KPI `Potensi Kerugian Belum Tercatat` (`BR-04`) di dasbor Owner!
- **Batch `Menunggu Verifikasi` (`pending`):** 1 draf `Kentang Goreng` (`2 pack / 2.000 g`) dari Barista `rina.barista`.
- **Stok Menipis:** `Sirup Vanilla` (`600 ml`, di bawah ROP `750 ml`).
- **Riwayat Waste:** 1 `pending` (`Susu UHT 200 ml`, `serving`), 1 `approved` (`Kentang Goreng 150 g`, `preparation`), dan 1 `rejected` (untuk demo *auto-rollback*).
- **Riwayat Promo & Mutasi 7 hari terakhir** agar grafik tren Owner langsung terisi.
