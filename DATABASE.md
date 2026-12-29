# DATABASE.md — Skema Database Convex (9 Tabel)

Ekstensi dari skema PRD v1.0 dengan penambahan **`stock_opnames`** (Stock Opname ringan), **`sessions`** (autentikasi token server-side), `incomingGroupId` (multi-tanggal barang masuk), dan **`unitCost` snapshot per batch**.

## 1. Ringkasan Tabel

### 1.1 `users`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `name` | `string` | Nama lengkap staf / pemilik |
| `username` | `string` | Unik (index: `by_username`) |
| `passwordHash` | `string` | Hash kata sandi / PIN |
| `role` | `"barista" \| "supervisor" \| "owner"` | Hak akses RBAC |
| `isActive` | `boolean` | Akun aktif / nonaktif |
| `lastLoginAt` | `number?` | Timestamp login terakhir |

### 1.1b `sessions`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `userId` | `Id<"users">` | Relasi user aktif (index: `by_user`) |
| `token` | `string` | Random session token unik (index: `by_token`) |
| `role` | `"barista" \| "supervisor" \| "owner"` | Salinan role untuk cek cepat di server |
| `expiresAt` | `number` | Masa berlaku token (default `7 hari`) |
| `createdAt` | `number` | Timestamp login |

### 1.2 `ingredients`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `name` | `string` | Nama bahan (misal: `Susu UHT Full Cream`) |
| `codePrefix` | `string` | Prefix kode batch (misal: `SSU`, `KTG`, `SRP`) |
| `category` | `"minuman" \| "snack" \| "makanan"` | Kategori sesuai menu 88 Coffee |
| `storageZone` | `"dry_storage" \| "chiller" \| "freezer"` | Zona penyimpanan |
| `baseUnit` | `"ml" \| "gram" \| "butir" \| "pcs"` | Satuan pakai terkecil |
| `purchaseUnitName` | `string` | Satuan beli (misal: `Karton`, `Pack`, `Botol`, `Tray`) |
| `conversionQty` | `number` | Isi per 1 satuan beli dalam `baseUnit` |
| `defaultPurchasePrice` | `number` | Harga beli referensi master (tidak ditimpa draf Barista) |
| `unitCost` | `number` | Harga pokok referensi = `defaultPurchasePrice / conversionQty` |
| `reorderPoint` | `number` | Batas minimum stok total (`baseUnit`) |
| `openShelfLifeDays` | `number` | Masa simpan setelah kemasan dibuka (hari) |
| `isActive` | `boolean` | Status aktif bahan |

### 1.3 `companion_menus`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `menuName` | `string` | Nama menu asli 88 Coffee (4–6 item) |
| `category` | `"coffee" \| "ice_coffee" \| "milkbase" \| "snack"` | Kelompok menu |
| `estimatedCost` | `number` | Estimasi HPP per porsi (Rp) |
| `sellingPrice` | `number` | Harga jual normal dari buku menu (Rp) |
| `isActive` | `boolean` | Aktif untuk generator promo |

### 1.4 `batches`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `ingredientId` | `Id<"ingredients">` | Index: `by_ingredient`, `by_status_expiry` |
| `incomingGroupId` | `string?` | Mengelompokkan baris multi-tanggal dari 1 submit barang masuk |
| `parentBatchId` | `Id<"batches">?` | Diisi jika hasil *auto-split* (`BR-01`) |
| `batchCode` | `string` | Format: `<PREFIX>-<DDMM>-B<N>` (contoh: `SSU-2412-B1`) |
| `initialQty` | `number` | Kuantitas awal saat batch dibuat (`baseUnit`) |
| `availableQty` | `number` | Kuantitas aktif siap pakai |
| `reservedWasteQty` | `number` | Kuantitas ditahan sementara (*pending hold* waste) |
| `purchasePriceUsed` | `number` | Harga beli per kemasan pada nota masuk |
| `unitCost` | `number` | **Snapshot** harga pokok per `baseUnit` (`purchasePriceUsed / conversionQty`) |
| `packageExpiryDate` | `string` | Tanggal kedaluwarsa kemasan (`YYYY-MM-DD`) |
| `openedAt` | `string?` | Tanggal pertama dibuka (`YYYY-MM-DD`) |
| `effectiveExpiryDate` | `string` | `min(packageExpiryDate, openedAt + openShelfLifeDays)` |
| `isOpened` | `boolean` | `true` jika sub-batch sudah dibuka |
| `status` | `"pending" \| "active" \| "expired" \| "depleted" \| "rejected"` | Status siklus hidup batch |
| `submittedBy` | `Id<"users">` | Barista/Supervisor penginput |
| `verifiedBy` | `Id<"users">?` | Supervisor pemverifikasi |
| `rejectionReason` | `string?` | Wajib jika `status === "rejected"` |
| `createdAt` | `number` | Timestamp dibuat |

### 1.5 `stock_movements`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `batchId` | `Id<"batches">` | Index: `by_batch`, `by_createdAt` |
| `ingredientId` | `Id<"ingredients">` | Relasi bahan |
| `type` | `"in" \| "out_regular" \| "out_promo" \| "waste" \| "opname_adjustment" \| "split_out" \| "split_in" \| "undo"` | Jenis mutasi lengkap |
| `qty` | `number` | Besar perubahan (`baseUnit`, positif untuk masuk, negatif untuk keluar) |
| `unitCostSnapshot` | `number` | Snapshot biaya saat mutasi terjadi |
| `actorId` | `Id<"users">` | Pelaku aksi |
| `notes` | `string?` | Misal: `"Lompat urutan FEFO"`, `"Undo dalam 5 detik"`, dll. |
| `createdAt` | `number` | Timestamp mutasi |

### 1.6 `promo_bundles`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `title` | `string` | Nama paket promo |
| `criticalBatchId` | `Id<"batches">` | Batch kritis utama |
| `ingredientId` | `Id<"ingredients">` | Bahan kritis |
| `criticalQtyPerPack` | `number` | Takaran bahan kritis per 1 paket (`baseUnit`) |
| `companionMenuId` | `Id<"companion_menus">` | Menu pendamping |
| `normalPrice` | `number` | Harga normal gabungan dari menu asli |
| `minSafePrice` | `number` | `(criticalQtyPerPack × batch.unitCost) + companionMenu.estimatedCost` |
| `promoPrice` | `number` | Harga jual promo (`>= minSafePrice`) |
| `promoCopyText` | `string` | Draf teks promosi siap salin ke WA / IG Story |
| `soldCount` | `number` | Jumlah paket terjual |
| `savedValueTotal` | `number` | Total nilai bahan kritis terselamatkan (Rp) |
| `status` | `"active" \| "closed"` | Otomatis `closed` jika stok batch habis/kurang |
| `createdBy` | `Id<"users">` | Supervisor pembuat |
| `createdAt` | `number` | Timestamp dibuat |

### 1.7 `waste_logs`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `batchId` | `Id<"batches">` | Index: `by_status`, `by_batch` |
| `ingredientId` | `Id<"ingredients">` | Relasi bahan |
| `qty` | `number` | Jumlah terbuang (`baseUnit`) |
| `lossValue` | `number` | `qty × batch.unitCost` (snapshot) |
| `reasonCategory` | `"storage" \| "preparation" \| "serving"` | Kategori wajib |
| `notes` | `string?` | Detail penyebab |
| `reportedBy` | `Id<"users">` | Barista pelapor |
| `status` | `"pending" \| "approved" \| "rejected"` | Status verifikasi |
| `rejectionReason` | `string?` | **Wajib** diisi saat `rejected` |
| `verifiedBy` | `Id<"users">?` | Supervisor pemverifikasi |
| `createdAt` | `number` | Timestamp lapor |
| `verifiedAt` | `number?` | Timestamp verifikasi |

### 1.8 `stock_opnames`
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `ingredientId` | `Id<"ingredients">` | Bahan yang dicek |
| `adjustedBatchId` | `Id<"batches">?` | Batch FEFO yang dikoreksi |
| `systemQty` | `number` | Saldo sistem saat pengecekan |
| `physicalQty` | `number` | Saldo fisik hasil hitung |
| `differenceQty` | `number` | `physicalQty - systemQty` |
| `differenceValue` | `number` | `Math.abs(differenceQty) × batch.unitCost` |
| `notes` | `string` | Alasan/catatan selisih (selisih lebih wajib buat batch baru + tanggal expired fisik) |
| `newBatchExpiryDate` | `string?` | Diisi jika `differenceQty > 0` (selisih lebih) |
| `status` | `"draft" \| "confirmed"` | Hanya koreksi stok saat `confirmed` |
| `checkedBy` | `Id<"users">` | Supervisor pemeriksa |
| `createdAt` | `number` | Timestamp dibuat |
| `confirmedAt` | `number?` | Timestamp dikonfirmasi |

## 2. Catatan Keamanan Transaksi
- Setiap mutation Convex berjalan **atomik** (tidak ada *race condition* antara *pending hold*, *auto-split*, dan *promo terjual*).
- Validasi `qty > 0`, `availableQty >= qty`, dan `rejectionReason.trim().length > 0` wajib dilakukan di server (bukan hanya di UI).
