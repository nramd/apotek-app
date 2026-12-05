---
version: 1
slug: "inventory-purchasing-workstation"
primary_target: "src/app/(operasional)/master/produk/page.tsx"
related_targets:
  - "src/components/products/product-table-client.tsx"
  - "src/components/products/stock-card-drawer.tsx"
  - "src/components/inventory/expired-stock-manager.tsx"
  - "src/components/analytics/defecta-client.tsx"
  - "src/components/purchasing/po-manager.tsx"
  - "src/components/purchasing/purchase-form.tsx"
---

# Surface Brief — Manajemen Obat, Kartu Stok/Batch & Pengadaan PBF

- **Mode:** Operate (high-frequency pharmacy inventory & PBF procurement workflows).
- **World:** `"Obsidian Frame & Crisp Indigo Canvas"` (`DESIGN.md`). Crisp `#FFFFFF` `1px`-bordered (`#E5E7F0`) spacious sortable tables on a `#F7F8FB` cloud canvas, single-row search + dropdown filter bar, Electric Indigo (`#673DE6`) primary actions and outline-primary secondary buttons, `#18142C` obsidian settlement/Auto-PO summary slab, mandatory `tabular-nums`, and distinct pharmaceutical semantic pills (`NARKOTIKA` crimson vs `PSIKOTROPIKA` violet).
- **Direction contract:**
  - THESIS: Keep dense multi-unit pharmacy catalogs, FEFO batches, and 3-stage PBF procurement crisp and scannable via single-row filter bars, sortable columns, spacious rows, and slide-over stock drawers.
  - OWN-WORLD: `#F7F8FB` cloud canvas, `#FFFFFF` `1px`-bordered tables (`#E5E7F0`), `#673DE6` primary/outline-primary actions, `#18142C` obsidian Auto-PO & Faktur summary slabs, and reserved clinical status badges.
  - STORY: Pharmacists search or scan barcodes in a single horizontal bar, sort stock or expiry dates directly in the table header, open `StockCardDrawer` without losing scroll position, and move seamlessly from Defecta to PO/SP and PBF invoice entry.
  - FIRST VIEWPORT: Clean `24px` page header with right-aligned action buttons, 4-tile condition summary, single-row search + stock/classification filters, and spacious sortable Master Obat table.
  - FORM: Obsidian Frame & Crisp Indigo Canvas; seed: none (pinned) — "referensi_design/design_ref1.png & design_ref2.png"
  - FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
- **Core Workflows:**
  1. Spacious scannable Master Obat table showing `<DrugClassBadge>`, multi-unit stock + active batches, HNA/HPP, sell price + margin %, sortable headers, and 1-click slide-over drawer (`StockCardDrawer`) for FEFO batch queue, mutation ledger, and multi-unit pricing without losing list scroll or filters.
  2. Urgency-prioritized Expired Stock / Batch management with slide-over disposal drawer and quick jump to `StockCardDrawer`.
  3. Connected 3-stage Procurement rail (`Defecta -> PO/SP -> Faktur PBF`): PBF filter & sticky Auto-PO slab on Defecta, distinct SP classification badges & 2-step cancel on PO/SP, and 2-row zero-horizontal-scroll item cards with PO quick-load, search-to-add, and ED `+1/+2/+3 Thn` presets on Faktur PBF.
