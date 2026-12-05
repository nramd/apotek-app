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
- **World:** `"Obsidian Frame & Crisp Indigo Canvas"` (`DESIGN.md`). Rounded `#F7F8FB` cloud canvas inside a dark `#1B1438` top frame, crisp `#FFFFFF` `1px`-bordered (`#E5E7F0`) KPI & alert cards, Electric Indigo (`#673DE6`) primary actions, `#18142C` dark obsidian focal slab reserved strictly for executive Omzet / Laba Bersih anchors, mandatory `tabular-nums`, and distinct pharmaceutical classification badges (`NARKOTIKA` crimson vs `PSIKOTROPIKA` violet).
- **Direction contract:**
  - THESIS: Unify executive pharmacy monitoring and regulatory reporting inside crisp 1px-bordered white panels with immediate action triggers and single-row period filters.
  - OWN-WORLD: `#F7F8FB` cloud canvas, `#FFFFFF` cards (`#E5E7F0` hairline), `#673DE6` Electric Indigo primary buttons/tabs, `#18142C` obsidian Omzet/Laba Bersih slab, and reserved Pine/Amber/Crimson/Violet status badges.
  - STORY: Owners and pharmacists check Omzet, margin, low-stock defecta, and near-expiry FEFO batches immediately and jump into PO creation, receiving, stock cards, or SIPNAP reports in one click.
  - FIRST VIEWPORT: Clean `24px` header + quick action buttons, pill-segmented `DashboardNav`, 4 KPI cards, and 2-column **Panel Peringatan Kritis**.
  - FORM: Obsidian Frame & Crisp Indigo Canvas; seed: none (pinned) — "referensi_design/design_ref1.png & design_ref2.png"
  - FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
- **Core Capabilities:**
  1. Dashboard Umum (`/`): 4 operational KPI cards (Omzet, Margin & Laba Kotor, Transaksi & Resep, Nilai Aset Stok HPP), immediate 2-column **Panel Peringatan Kritis** (Obat Defecta + Batch ED ≤90 hari) with direct **`Buat PO (Defecta)`**, **`Terima Faktur`**, **`Kelola & Musnahkan ED`**, and inline **`Kartu Stok`** drawer triggers, plus 7-day sales frequency and drug-class distribution.
  2. Sub-Dashboards (`/dashboard/penjualan`, `/dashboard/persediaan`, `/dashboard/pembelian`): Consistent crisp-white telemetry surfaces and quick-action links.
  3. Laporan (`/laporan`): 1-click period presets (`Hari Ini`, `7 Hari`, `Bulan Ini`, `30 Hari`), visible indigo `Terapkan` action, executive operational & alert snapshot bar, dark `#18142C` Laba Bersih slab, Indonesian mutation type badges, and direct alert-to-module action triggers on `Stok Minimum & ED`.
