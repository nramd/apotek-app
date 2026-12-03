---
name: Apotek Utama Design System
description: High-density clinical pharmacy POS and ERP visual system built on soft shift-safe neutral surfaces, emerald action anchors, tabular numerals, and non-ambiguous drug safety semantics.
colors:
  primary-emerald: "#177a52"
  primary-emerald-deep: "#126140"
  primary-emerald-soft: "#ebf4ef"
  terminal-slab: "#15221c"
  terminal-slab-elevated: "#21342b"
  canvas-sage: "#f3f5f3"
  surface-paper: "#fafbfa"
  surface-subtle: "#f7f8f7"
  surface-recessed: "#eef1ef"
  border-hairline: "#dfe3e0"
  border-strong: "#cfd6d2"
  ink-primary: "#15221c"
  ink-secondary: "#3f4f47"
  ink-muted: "#4d5d55"
  ink-quiet: "#5b6b63"
  semantic-narkotika: "#b91c1c"
  semantic-psikotropika: "#7e22ce"
  semantic-danger: "#be123c"
  semantic-fefo-amber: "#b45309"
  semantic-info: "#0369a1"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.02em"
    fontFeature: "tnum"
  micro:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.625rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.04em"
    fontFeature: "tnum"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary-emerald}"
    textColor: "{colors.surface-paper}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-emerald-deep}"
  button-secondary:
    backgroundColor: "{colors.surface-paper}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
    height: "32px"
  button-terminal-action:
    backgroundColor: "{colors.primary-emerald}"
    textColor: "{colors.surface-paper}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "40px"
  chip-unit:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  input-search:
    backgroundColor: "{colors.surface-paper}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "10px 14px"
    height: "44px"
  card-panel:
    backgroundColor: "{colors.surface-paper}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "12px"
  card-total-slab:
    backgroundColor: "{colors.terminal-slab}"
    textColor: "{colors.surface-paper}"
    rounded: "{rounded.lg}"
    padding: "12px"
---

# Design System: Apotek Utama

## Overview

**Creative North Star: "The Dispensary Ledger"**

Apotek Utama is designed for multi-hour pharmacy counter shifts where eye comfort, numerical scanning speed, and zero-mistake drug safety matter more than decorative flair. Instead of blinding `#ffffff` cards floating over `#000000` shadows, the visual language pairs calm off-white sage paper canvases with crisp hairline borders, clinical emerald action anchors, and a high-contrast dark slate ledger slab strictly reserved for final checkout settlement.

Every operational screen treats inventory, pricing, batch expiry, and regulated dispensing as a tactile, keyboard-ready ledger. Prices, stock quantities, and conversion ratios lock into aligned tabular columns so pharmacists and cashiers can compare packaging tiers, FEFO batch dates, and change amounts at a glance under counter lighting.

**Key Characteristics:**
- Shift-safe warm-sage neutral surfaces calibrated to reduce glare during 8-hour POS shifts.
- Proportional split-pane workstation density with independent scroll regions and above-the-fold checkout actions.
- Mandatory `tabular-nums` alignment paired with monospace batch, SKU, and keyboard-shortcut hints.
- Unambiguous semantic color separation across FEFO expiry states, stock thresholds, and Indonesian drug classifications (OOT, Prekursor, Psikotropika, Narkotika).

## Colors

The palette anchors calm neutral work surfaces around one authoritative clinical emerald accent, keeping safety hues free exclusively for regulatory drug classifications and inventory risk.

### Primary
- **Clinical Emerald** (`#177a52`): Primary interactive actions (`Bayar · F2`, active filter pills, focus outlines, selected unit accents).
- **Clinical Emerald Deep** (`#126140`): Hover and pressed states for primary interactive buttons and high-emphasis emerald links.
- **Clinical Emerald Soft** (`#ebf4ef`): Active catalog selection tint, `Pas (F10)` quick-cash highlight, and verified-session badges.

### Secondary
- **Terminal Slab Slate** (`#15221c`): High-contrast dark anchor strictly for the sticky `Total Tagihan` and primary checkout bar at the bottom of the POS rail.
- **Terminal Slab Elevated** (`#21342b`): Secondary action buttons inside the dark settlement footer (`Tunda · F4`, secondary reset control).
- **Narkotika Crimson** (`#b91c1c`): Reserved exclusively for `NARKOTIKA` badges (paired with a live red indicator dot) and hard SIPNAP compliance blockers.
- **Psikotropika Violet** (`#7e22ce`): Distinct regulatory category tint for `PSIKOTROPIKA` items so they never visually collide with `NARKOTIKA` or `OBAT_KERAS`.
- **Dispensary Rose** (`#be123c`): Zero-stock alerts (`Habis`), critical error banners, and `OBAT_KERAS` / `OOT` classification pills.
- **FEFO Amber** (`#b45309`): Near-expiry alerts (`<= 90` days remaining), low-stock (`Menipis`) status, `PREKURSOR` classification, and held-queue indicators.
- **Info Cerulean** (`#0369a1`): `BEBAS_TERBATAS` classification and non-blocking recipe / batch informational hints.

### Neutral
- **Canvas Sage** (`#f3f5f3`): Base workspace backdrop behind split-pane workstations.
- **Surface Paper** (`#fafbfa`): Primary card, catalog row, and input background — softer than `#ffffff` under bright counter screens.
- **Surface Subtle** (`#f7f8f7`): Secondary controls, resting unit chips, and compact disclosure toggles.
- **Surface Recessed** (`#eef1ef`): Segmented tab rails, keyboard hint caps (`F1`–`F10`), and quiet metadata wells.
- **Border Hairline** (`#dfe3e0`): Standard 1px structural boundaries separating panes, catalog rows, and cart items.
- **Border Strong** (`#cfd6d2`): Emphasized interactive outlines on packaging unit buttons and numeric steppers.
- **Ink Primary** (`#15221c`): Headings, drug names, line totals, and active payment numerals.
- **Ink Secondary** (`#3f4f47`): Subtitles, table headers, and unit labels.
- **Ink Muted** (`#4d5d55`): Generic ingredient names, explanatory captions, and inline summary metrics.
- **Ink Quiet** (`#5b6b63`): Placeholders and inactive icon chrome.

### Named Rules
**The Shift-Safe Canvas Rule.** Never fill workstation canvases or data cards with pure `#ffffff` or pure `#000000`. Use Canvas Sage (`#f3f5f3`) behind Surface Paper (`#fafbfa`) panels to eliminate harsh halation over long shifts.
**The Reserved Regulatory Spectrum Rule.** Never reuse crimson, violet, or amber for decorative badges or promo marketing; those hues belong solely to Narkotika/SIPNAP, Psikotropika, stock depletion, and FEFO expiry urgency.
**The Single High-Contrast Anchor Rule.** Restrict the dark Terminal Slab (`#15221c`) footer to the settlement block (`Total Tagihan` + primary `Bayar` CTA) so the cashier's eye snaps immediately to the final amount and trigger.

## Typography

**Display Font:** Plus Jakarta Sans (with ui-sans-serif, system-ui, sans-serif fallback)
**Body Font:** Plus Jakarta Sans (with ui-sans-serif, system-ui, sans-serif fallback)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, monospace fallback)

**Character:** Tightly tracked geometric sans-serif headings keep medical terminology crisp at compact ERP densities, while JetBrains Mono anchors SKU codes, FEFO batch identifiers, keyboard shortcuts, and currency columns.

### Hierarchy
- **Display** (`700`, `22px / 1.375rem`, `1.2` line-height, `-0.02em` tracking): Total Tagihan settlement figures (`tabular-nums`) and top page titles.
- **Headline** (`700`, `18px / 1.125rem`, `1.25` line-height, `-0.015em` tracking): Operational workstation headers (`Kasir POS FEFO`).
- **Title** (`600`, `14px / 0.875rem`, `1.35` line-height): Product titles, active tab labels, and dialog headers.
- **Body** (`400`, `13px / 0.8125rem`, `1.45` line-height): Generic active ingredients, cart row details, and inline customer/doctor metadata (`<= 70ch` prose max).
- **Label** (`600`, `11px / 0.6875rem`, `1.3` line-height, `+0.02em` tracking, `font-variant-numeric: tabular-nums`): Batch codes, expiry dates, stock badges, and shortcut keycaps.

### Named Rules
**The Universal Tabular Numeral Rule.** Every currency amount, discount rate, batch date, stock level, conversion multiplier, and receipt calculation must carry `tabular-nums` (`font-variant-numeric: tabular-nums`) so digits align vertically while values update live.
**The Self-Hosted Font Invariant.** Bundle variable `.woff2` font files directly via `next/font/local` so production and offline on-premise pharmacy deployments never block on external font CDNs.

## Layout

Workstations run inside a bounded desktop shell featuring a persistent 248px left navigation sidebar, a single-row operational status header (session code, active pharmacy tenant, warehouse, shift duration, account), and full-width operational content.

On the `/kasir` terminal, the workspace splits into a balanced 12-column grid (`grid-cols-1 lg:grid-cols-12`, 12px gap) locked inside the desktop viewport (`lg:h-[calc(100dvh-152px)]`, `min-h-[540px]`):
- **Left Pane (`lg:col-span-7`):** Search-first catalog & queue browser with independent internal vertical scrolling, keeping the barcode/search input, mode tabs (`Katalog Obat`, `Tebus Resep`, `Paket`, `Antrean Tunda`), and quick filter pills pinned above the list.
- **Right Pane (`lg:col-span-5`):** Checkout rail containing compact walk-in / customer-physician disclosure at top, scrollable cart line items in the middle, collapsible adjustments (`Diskon, Voucher & Tuslah / Embalase`), inline multi-method payment tabs (`Tunai`, `QRIS`, `Transfer`, `EDC`, `Split`), and the pinned dark Terminal Slab settlement footer guaranteed above the `800px` desktop fold.
- **Responsive Collapse (`< 1024px`, tested at `390×844`):** Sidebar collapses to a bottom-right drawer trigger and both POS panes stack cleanly in natural reading order (catalog search -> cart -> payment) with zero horizontal overflow.

## Elevation & Depth

Surfaces are **flat-by-default** (`box-shadow: none` at rest) and rely on calibrated 1px tonal boundaries (`#dfe3e0` over `#f3f5f3` -> `#fafbfa` -> `#eef1ef`) to separate hierarchy without smoky drop shadows. Depth appears only sparingly on active floating overlays (`F1` shortcut dialog and mobile sidebar drawer) and subtle selection highlights.

### Shadow Vocabulary
- **Flat Card Rest** (`box-shadow: none`): Default state for catalog cards, cart rows, and split-pane containers.
- **Modal Backdrop Scrim** (`box-shadow: 0 20px 44px -12px rgba(21, 34, 28, 0.22)`): Applied only to keyboard shortcut dialogs and confirmation overlays over a `backdrop-blur-[2px]` dim layer.

### Named Rules
**The Flat-By-Default Rule.** Never stack drop shadows inside nested ERP panels; separate zones with 1px `#dfe3e0` hairlines and subtle `#f7f8f7` / `#eef1ef` surface shifts.

## Shapes

Corners follow a restrained, functional technical radius scale that keeps dense rows crisp while visually distinguishing status pills from interactive controls:
- **Pills & Badges (`9999px`):** Status semantics (`DrugClassBadge`, `ExpiryBadge`, `StockStatusBadge`) use full pill curvature so they scan cleanly as metadata rather than clickable buttons.
- **Buttons, Unit Chips & Steppers (`6px`–`8px`):** Tactile controls (`8px` medium buttons, `6px` compact micro-buttons and keycaps) feel grounded and unmistakable as interactive targets.
- **Panes, Cards & Search Field (`12px`):** Primary split-pane columns, catalog item cards, cart rows, and the hero barcode search input share a `12px` outer radius for structural cohesion.

## Components

### Buttons
Compact, tactile controls built for high-frequency pointer and keyboard execution.
- **Shape:** Medium functional curve (`8px` radius on `Bayar · F2`, secondary links, and payment method tabs; `6px` on inline action buttons).
- **Primary:** Clinical Emerald (`#177a52`) background with `#fafbfa` text, `10px 16px` padding, `40px` height inside the dark settlement slab (`Bayar · F2`).
- **Hover / Focus:** Shifts to `#126140` on hover; `:focus-visible` shows a crisp 2px Clinical Emerald ring (`#177a52`).
- **Secondary / Ghost / Destructive Confirmation:** Surface Paper (`#fafbfa`) with `1px solid #cfd6d2` border; destructive actions like cart `Reset` transition inline into a 2-step `Yakin?` pill confirmation instead of firing a browser `window.confirm`.

### Chips
Quick-tap packaging tiers, filter pills, and cash denominations engineered to prevent numeric typing bottlenecks.
- **Style:** Resting unit chips use Surface Subtle (`#f7f8f7`) with `1px solid #cfd6d2`, `#15221c` unit label, and `#177a52` bold `tabular-nums` price; Tunai quick denominations (`Pas (F10)`, `10rb`, `20rb`, `50rb`, `100rb`) share crisp `1px` outlined pills.
- **State:** Selected mode filters fill with `#177a52` and `#fafbfa` ink; active unit selections inside cart rows highlight with `#ebf4ef` and `#177a52` border.

### Cards / Containers
Structured paper containers anchored by hairlines rather than drop shadows.
- **Corner Style:** Soft technical (`12px` radius).
- **Background:** Surface Paper (`#fafbfa`) resting over Canvas Sage (`#f3f5f3`); active keyboard-selected catalog rows tint subtly to `#ebf4ef`.
- **Shadow Strategy:** Flat (`none`), separated by `1px solid #dfe3e0` hairlines.
- **Internal Padding:** Compact density (`12px` for pane headers, catalog rows, cart items, and checkout blocks).

### Inputs / Fields
Scan-ready inputs optimized for barcode readers and rapid numerical entry.
- **Style:** `1px solid #cfd6d2` on `#fafbfa` (`12px` radius for search bar at `44px` height; `8px` radius for inline currency/quantity fields).
- **Focus:** Border transitions to `#177a52` with soft `#ebf4ef` focus halo; catalog search auto-focuses on mount (`F3` / `Ctrl+K` shortcut).
- **Error / Disabled:** SIPNAP missing-field warnings highlight in Dispensary Rose (`#be123c`) with a 3-point checklist directly gating checkout submission.

### Navigation
Single-rail navigation separated from the active POS split view.
- **Treatment:** 248px collapsible left sidebar on desktop (`#f1f9f5` / `#fafbfa` active pill) collapsing into a floating bottom-right toggle on mobile viewports (`< 1024px`). Top status strip carries shift code, active tenant, warehouse, shift timer, and session controls without competing with transaction actions.

### Signature Component: POS Checkout Rail & Pharmacy Semantic Badges
- **Checkout Rail (`kasir-pos` right column):** Combines inline Walk-in / SIPNAP patient-doctor disclosure, FEFO-annotated cart rows (`Potong: X / Stok Y`, earliest batch code + ED date, split-lot indicator), collapsible pricing extras (`Diskon`, `Voucher`, `Embalase`, `Tuslah`, `Ongkir`), instant 5-method payment tabs (non-cash auto-filling `grandTotal`), and the dark `#15221c` Total Tagihan + `Bayar · F2` settlement block.
- **Semantic Badges (`DrugClassBadge`, `ExpiryBadge`, `StockStatusBadge`):** Color-coded pills combining exact batch metadata, remaining day urgency (`ED Hari Ini` / `Kritis <= 30h` / `Waspada <= 90h`), stock thresholds (`Habis` / `Menipis` / `Tersedia`), and distinct regulatory styling (`NARKOTIKA` crimson vs `PSIKOTROPIKA` violet).

## Do's and Don'ts

### Do:
- **Do** enforce `tabular-nums` on every price, stock badge, percentage, and receipt figure across all POS and ERP tables.
- **Do** highlight `NARKOTIKA` (`#b91c1c` crimson + indicator dot) distinctly from `PSIKOTROPIKA` (`#7e22ce` violet) and `OBAT_KERAS` (`#be123c` rose).
- **Do** keep `Total Tagihan` and primary checkout triggers pinned inside the first `800px` desktop viewport without stacked confirmation modals.
- **Do** preview the nearest FEFO batch code and expiry date on both catalog rows and cart items before checkout commits stock.

### Don't:
- **Don't** render pure `#ffffff` backgrounds on large multi-hour cashier surfaces or pure `#000000` drop shadows.
- **Don't** trigger `window.confirm`, `window.alert`, or stacked payment popups during standard `Tunai`, `QRIS`, `Transfer`, or `EDC` checkouts.
- **Don't** round or convert exact `Decimal` monetary values using native JavaScript `number` arithmetic in pricing or tax displays.
