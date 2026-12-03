---
version: 1
slug: "dashboard-laporan-workstation"
primary_target: "src/app/(operasional)/page.tsx"
related_targets:
  - "src/components/dashboard/critical-alerts-panel.tsx"
  - "src/components/dashboard/dashboard-nav.tsx"
  - "src/app/(operasional)/dashboard/penjualan/page.tsx"
  - "src/app/(operasional)/dashboard/persediaan/page.tsx"
  - "src/app/(operasional)/dashboard/pembelian/page.tsx"
  - "src/app/(operasional)/laporan/page.tsx"
---

# Surface Brief — Dashboard Operasional & Laporan Apotek

- **Mode:** Operate (daily clinical & business monitoring with direct jump-to-action).
- **World:** `"The Dispensary Ledger"` (`DESIGN.md`). Soft neutral `#f3f5f3` / `#fafbfa` surfaces, flat `#dfe3e0` hairlines, Clinical Emerald (`#177a52`) primary actions, `#15221c` dark focal card reserved strictly for executive Omzet / Laba Bersih anchors, mandatory `tabular-nums`, distinct pharmaceutical classification badges (`NARKOTIKA` crimson vs `PSIKOTROPIKA` violet).
- **Core Capabilities:**
  1. Dashboard Umum (`/`): 4 operational KPI cards (Omzet, Margin & Laba Kotor, Transaksi & Resep, Nilai Aset Stok HPP), immediate 2-column **Panel Peringatan Kritis** (Obat Defecta + Batch ED ≤90 hari) with direct **`Buat PO (Defecta)`**, **`Terima Faktur`**, **`Kelola & Musnahkan ED`**, and inline **`Kartu Stok`** drawer triggers, plus 7-day sales frequency and drug-class distribution.
  2. Sub-Dashboards (`/dashboard/penjualan`, `/dashboard/persediaan`, `/dashboard/pembelian`): Consistent soft-neutral telemetry surfaces and quick-action links.
  3. Laporan (`/laporan`): 1-click period presets (`Hari Ini`, `7 Hari`, `Bulan Ini`, `30 Hari`), visible emerald `Terapkan` action, executive operational & alert snapshot bar, dark `#15221c` Laba Bersih slab, Indonesian mutation type badges, and direct alert-to-module action triggers on `Stok Minimum & ED`.
