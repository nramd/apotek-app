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
- **World:** `"The Dispensary Ledger"` (`DESIGN.md`). Soft neutral `#f3f5f3` / `#fafbfa` surfaces, flat `#dfe3e0` hairlines, Clinical Emerald (`#177a52`) primary actions, `#15221c` dark ledger slab strictly for settlement/Auto-PO summary bars, mandatory `tabular-nums`, and distinct pharmaceutical semantic pills (`NARKOTIKA` crimson vs `PSIKOTROPIKA` violet).
- **Core Workflows:**
  1. Compact scannable Master Obat table showing `<DrugClassBadge>`, multi-unit stock + active batches, HNA/HPP, sell price + margin %, and 1-click slide-over drawer (`StockCardDrawer`) for FEFO batch queue, mutation ledger, and multi-unit pricing without losing list scroll or filters.
  2. Urgency-prioritized Expired Stock / Batch management with slide-over disposal drawer and quick jump to `StockCardDrawer`.
  3. Connected 3-stage Procurement rail (`Defecta -> PO/SP -> Faktur PBF`): PBF filter & sticky Auto-PO slab on Defecta, distinct SP classification badges & 2-step cancel on PO/SP, and 2-row zero-horizontal-scroll item cards with PO quick-load, search-to-add, and ED `+1/+2/+3 Thn` presets on Faktur PBF.
