# ARCHITECTURE.md — Arsitektur Teknis 88-FEFO

## 1. Gambaran Arsitektur
```text
Browser / Mobile PWA (React + Vite + Tailwind)
   │
   ├── Auth & RBAC Context (session token di localStorage / Convex query)
   ├── Reactive Queries & Mutations ──► Convex Cloud (Realtime DB + Server Functions)
   └── Client-Side Export
         ├── SheetJS (xlsx) ──► Download .xlsx
         └── jsPDF + autotable ──► Download .pdf
```

## 2. Rencana Struktur Folder
```text
88Cafe-Banyumas/
├── convex/
│   ├── schema.ts              # 8 tabel Convex + indexes
│   ├── auth.ts                # login, session check, CRUD akun staf
│   ├── ingredients.ts         # CRUD master bahan & companion_menus
│   ├── batches.ts             # input draf, verifikasi (sahkan/koreksi/tolak), auto-split, FEFO query
│   ├── waste.ts               # input pending hold, verifikasi (terima/tolak + auto-rollback)
│   ├── promos.ts              # generator promo kritis, minSafePrice, catat terjual, undo
│   ├── opname.ts              # stock opname ringan & konfirmasi koreksi batch
│   ├── reports.ts             # agregasi KPI Owner & dataset ekspor
│   ├── seed.ts                # seed data asli dari foto menu 88 Coffee + 3 akun demo
│   └── lib/
│       └── fefo.ts            # kalkulasi effectiveExpiryDate, status H-3/H-7/expired
├── public/
│   ├── manifest.json          # konfigurasi PWA
│   └── icons/                 # ikon app 192x192, 512x512
├── src/
│   ├── main.tsx
│   ├── App.tsx                # router & ProtectedRoute per role
│   ├── index.css              # Tailwind + design tokens dari DESIGN.md
│   ├── components/
│   │   ├── layout/            # AppShell (Sidebar desktop + BottomNav mobile)
│   │   ├── ui/                # Button, Badge, Modal, Card, ToastUndo, EmptyState
│   │   └── charts/            # WasteTrendChart, ZoneValuationChart
│   ├── lib/
│   │   ├── format.ts          # formatRupiah, formatQty, formatTanggalID
│   │   ├── exportExcel.ts     # SheetJS exporter (.xlsx)
│   │   └── exportPdf.ts       # jsPDF exporter (.pdf)
│   └── pages/
│       ├── LoginPage.tsx
│       ├── barista/           # FefoPage, WastePage, PromoPage
│       ├── supervisor/        # DashboardPage, InventarisPage, PromoPage, AuditPage
│       └── owner/             # DashboardPage, MonitoringPage, LaporanPage
├── AGENTS.md
├── PRD.md
├── DESIGN.md
├── ARCHITECTURE.md
├── DATABASE.md
├── SEED_DATA.md
└── TASKS.md
```

## 3. Strategi Routing & Guard
- Gunakan `react-router-dom`.
- Komponen `<ProtectedRoute allowedRoles={[...]} />` mengecek sesi aktif:
  - Belum login → redirect ke `/`.
  - Role tidak cocok → redirect ke beranda role masing-masing (`/barista/fefo`, `/supervisor/dashboard`, atau `/owner/dashboard`).
- Pada sisi **Convex backend**, setiap mutation tetap wajib memverifikasi `actor.role` (keamanan tidak boleh hanya mengandalkan UI).

## 4. Aturan Tanggal & Zona Waktu
- Seluruh perhitungan `today`, `H-3`, `H-7`, dan `expired` menggunakan zona waktu **WIB (`Asia/Jakarta`)** dalam format string ISO tanggal `YYYY-MM-DD` agar tidak meleset akibat perbedaan UTC.
- Ambang peringatan kritis:
  - `Chiller`: `daysLeft <= 3` → **Kritis**
  - `Dry Storage` & `Freezer`: `daysLeft <= 7` → **Kritis**
  - `daysLeft < 0` → **KEDALUWARSA (`expired`)**

## 5. PWA & Ekspor Client-Side
- **PWA:** `public/manifest.json` + *service worker* ringan (cache shell statis agar cepat dibuka di HP staf; data inventaris tetap real-time dari Convex).
- **Excel (`.xlsx`):** SheetJS membuat workbook multi-sheet (Ringkasan KPI, Mutasi FEFO, Food Waste, Promo Kritis).
- **PDF (`.pdf`):** `jsPDF` + `jspdf-autotable` menghasilkan laporan ber-header **88 Coffee Kota Lama Banyumas**, rentang tanggal filter, ringkasan angka, dan tabel rincian siap cetak.
