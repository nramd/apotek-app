---
version: 1
slug: "src-app-operasional-page-tsx"
primary_target: "src/app/(operasional)/page.tsx"
related_targets: []
---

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

# Surface Brief — Apothecary Cobalt & Warm Linen (App-Wide Redesign)

- **Mode:** Operate (daily clinical & business workstation across 8-hour shifts).
- **Primary Anchor:** App Shell, Dashboard, Kasir POS, Master Produk, Pembelian, & Laporan.

## Direction contract

THESIS: Replace the pale sage monochrome interface with an architectural dark-charcoal navigation rail, warm-linen daylight canvas, elevated warm-ivory cards, and a WCAG AAA Apothecary Cobalt primary anchor so sidebar, topbar, elevated cards, and risk states separate cleanly without border clutter.
OWN-WORLD: Dark charcoal rail (#18191d, elevated #23252c, active cobalt pill #27324b, rail ink #f4f2ec), frosted warm alabaster topbar (#faf8f4), daylight warm-linen canvas (#f3f0ea), elevated warm-ivory cards (#fdfcfa) with soft ambient shadow (0 1px 2px rgb(24 25 29 / 0.04), 0 6px 18px -10px rgb(24 25 29 / 0.07)), primary Apothecary Cobalt (#1e4fd6 / hover #173fb3 / soft #edf2fd), reserved semantic botanical pine (#157347), FEFO ochre (#b45309), crimson (#be123c / #b91c1c), plum (#7e22ce), and cerulean (#0369a1); Plus Jakarta Sans + JetBrains Mono with universal tabular-nums. Signature moves: Provenance Header Band on drawers/alert headers and leading status dot/tint severity rows without harsh borders.
STORY: Pharmacists, cashiers, and owners scan KPIs, defecta/FEFO alerts, POS carts, and ERP tables effortlessly across long shifts, distinguishing primary actions (Cobalt) from regulatory and inventory risks (Pine/Ochre/Crimson/Plum) immediately.
FIRST VIEWPORT: Persistent 256px dark charcoal left sidebar with menu search and active cobalt selection, 56px warm alabaster topbar (Kode Sesi, Gudang, Kasir POS, Resep, shift status, UserMenu), and spacious warm-linen workspace showing DashboardNav, 4 KPI cards (dark charcoal Omzet slab + 3 elevated ivory cards), and 2-column CriticalAlertsPanel with Provenance Headers.
FORM: Apothecary Cobalt & Warm Linen (candidate 5 of 7); seed:cd774144d1bfde3a
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
