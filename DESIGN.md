---
name: Apotek Utama Design System
description: Architectural dark-charcoal navigation rail, warm-linen daylight workspace, elevated warm-ivory cards, WCAG AAA Apothecary Cobalt interactive anchors, tabular numerals, and unambiguous pharmacy regulatory semantics.
colors:
  primary-cobalt: "#1e4fd6"
  primary-cobalt-deep: "#173fb3"
  primary-cobalt-soft: "#edf2fd"
  primary-cobalt-border: "#c3d4f9"
  primary-slab-cta: "#2563eb"
  rail-charcoal: "#18191d"
  rail-elevated: "#23252c"
  rail-active: "#27324b"
  rail-border: "#2c2f38"
  rail-ink: "#f4f2ec"
  rail-muted: "#9e9c96"
  rail-accent: "#6094ff"
  topbar-alabaster: "#faf8f4"
  canvas-linen: "#f3f0ea"
  surface-ivory: "#fdfcfa"
  surface-subtle: "#f7f4ee"
  surface-muted: "#ece8e0"
  border-hairline: "#e4dfd5"
  border-strong: "#cfc9bc"
  ink-primary: "#18191d"
  ink-heading: "#14161b"
  ink-secondary: "#3b3936"
  ink-muted: "#5c5952"
  ink-quiet: "#5f5b53"
  slab-charcoal: "#18191d"
  slab-elevated: "#252730"
  slab-ink: "#f8f7f3"
  slab-muted: "#b5b2aa"
  semantic-pine: "#157347"
  semantic-pine-soft: "#eaf6ef"
  semantic-narkotika: "#b91c1c"
  semantic-psikotropika: "#7e22ce"
  semantic-danger: "#be123c"
  semantic-danger-soft: "#fdf0f3"
  semantic-fefo-amber: "#b45309"
  semantic-fefo-soft: "#fef5e7"
  semantic-info: "#0369a1"
  semantic-info-soft: "#ecf5fc"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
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
  md: "9px"
  lg: "12px"
  card: "14px"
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
    backgroundColor: "{colors.primary-cobalt}"
    textColor: "{colors.surface-ivory}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.primary-cobalt-deep}"
  button-secondary:
    backgroundColor: "{colors.surface-ivory}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
    height: "36px"
  button-terminal-action:
    backgroundColor: "{colors.primary-slab-cta}"
    textColor: "{colors.surface-ivory}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "40px"
  chip-unit:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  input-search:
    backgroundColor: "{colors.surface-ivory}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
    height: "38px"
  card-panel:
    backgroundColor: "{colors.surface-ivory}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.card}"
    padding: "16px"
  card-total-slab:
    backgroundColor: "{colors.slab-charcoal}"
    textColor: "{colors.slab-ink}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: Apotek Utama

## Overview

**Visual Direction: "Apothecary Cobalt & Warm Linen"**

Apotek Utama pairs an architectural dark charcoal navigation rail (`#18191d`), a warm alabaster status topbar (`#faf8f4`), and a daylight warm-linen backdrop (`#f3f0ea`) with elevated warm-ivory cards (`#fdfcfa`) so every layer of the workspace separates naturally without heavy border clutter or sterile `#ffffff` glare during 8-hour pharmacy shifts.

Primary interactive actions use WCAG AAA **Apothecary Cobalt** (`#1e4fd6`, `#2563eb` on dark settlement slabs), keeping **Botanical Pine** (`#157347`), **FEFO Amber** (`#b45309`), **Dispensary Rose** (`#be123c`), **Narkotika Crimson** (`#b91c1c`), **Psikotropika Violet** (`#7e22ce`), and **Info Cerulean** (`#0369a1`) strictly reserved for financial profitability, active shift health, stock/expiry alerts, and Indonesian pharmacy regulatory classifications.

## Colors

### Shell & Surfaces
- **Rail Charcoal** (`#18191d`, elevated `#23252c`, active selection `#27324b` with `#6094ff` accent dot): Persistent 256px desktop navigation rail and mobile drawer.
- **Topbar Alabaster** (`#faf8f4`): Sticky 56px operational header separating tenant/session controls cleanly from both the dark rail and warm-linen workspace.
- **Canvas Linen** (`#f3f0ea`): Shift-safe warm neutral backdrop.
- **Surface Ivory** (`#fdfcfa`): Primary elevated card, form, drawer, and POS pane surface (paired with `.erp-card` ambient elevation).
- **Surface Subtle / Muted** (`#f7f4ee` / `#ece8e0`): Provenance Header Bands, table headers, segmented tracks, and recessed filter wells.

### Primary & High-Contrast Anchor
- **Apothecary Cobalt** (`#1e4fd6`, hover `#173fb3`, soft `#edf2fd`, border `#c3d4f9`): Primary CTAs, active tabs, focus rings, unit selection accents, and chart bars.
- **Dark Settlement & Executive Slab** (`#18191d`, elevated `#252730`, ink `#f8f7f3`): Strictly reserved for executive Omzet / Laba Bersih / Aset Stok summary slabs and the sticky POS `Total Tagihan` footer (paired with bright Cobalt `#2563eb` for `Bayar · F2`).

### Clinical & Regulatory Semantics
- **Botanical Pine** (`#157347` / soft `#eaf6ef`): Active cashier session (`Buka sejak`), stock-safe (`Tersedia`), gross/net profit metrics, and stock inflow deltas.
- **Narkotika Crimson** (`#b91c1c` + indicator dot): Exclusively for `NARKOTIKA` classifications and SIPNAP compliance blockers.
- **Psikotropika Violet** (`#7e22ce`): Distinct pill styling for `PSIKOTROPIKA` items.
- **Dispensary Rose** (`#be123c` / soft `#fdf0f3`): Zero-stock alerts (`Habis`), overdue payables, and `OBAT_KERAS` / `OOT` badges.
- **FEFO Amber** (`#b45309` / soft `#fef5e7`): Near-expiry alerts (`<= 90` days), low stock (`Menipis`), and `PREKURSOR` classifications.
- **Info Cerulean** (`#0369a1` / soft `#ecf5fc`): `BEBAS_TERBATAS`, open PO/prescription counts, and informational statuses.

## Typography & Numerals

- **Primary UI Font:** Self-hosted `Plus Jakarta Sans` (`next/font/local`) across headings, labels, controls, and table cells.
- **Mono & Data Font:** Self-hosted `JetBrains Mono` (`next/font/local`) for SKU codes, FEFO batch identifiers, session codes, and shortcut keycaps (`F1`–`F10`).
- **Universal `tabular-nums`:** Every currency figure, margin percentage, batch expiry date, stock quantity, and conversion ratio enforces `font-variant-numeric: tabular-nums`.

## Elevation, Shapes & Signature Moves

- **Soft Ambient Card Elevation (`.erp-card`):** `border-radius: 14px`, `1px solid rgb(228 223 213 / 0.85)`, and `0 1px 2px rgb(24 25 29 / 0.04), 0 6px 18px -10px rgb(24 25 29 / 0.07)` — replacing flat sage outlines with natural figure-ground lift without heavy shadows.
- **Provenance Header Band (`.provenance-band`):** Warm `#f7f4ee` header bands inside alert panels, tables, and the `/login` header (`#18191d`) establish context cleanly.
- **Single Inset Select Chevron:** Global CSS hides native Chromium/WebKit arrows and `::picker-icon` (`select:not([multiple]):not([size])::picker-icon { display: none; }`) and draws one crisp inset SVG chevron (`right 0.75rem`, `pr-9`).
- **Severity Indicators Without One-Sided Borders:** Critical defecta, near-expiry, and risk rows signal severity via leading indicator dots and soft semantic row tints rather than one-sided vertical bar strips.

## Do's and Don'ts

### Do:
- **Do** use centralized CSS custom properties / Tailwind semantic tokens (`bg-background`, `bg-surface`, `bg-slab`, `text-foreground`, `bg-primary`, `text-status-success`) across every surface.
- **Do** keep `whitespace-nowrap` on status/expiry `Badge` pills and inline KPI links so batch metadata and short actions never split awkwardly mid-pill.
- **Do** preserve `tabular-nums` on every price, stock badge, percentage, and receipt calculation.

### Don't:
- **Don't** render pure `#ffffff` operational surfaces (thermal/document print views excepted) or legacy cool-gray/sage hexes.
- **Don't** use one-sided `border-l-2`/`border-l-4` bars on rounded boxes or eyebrow kickers above section headings.
- **Don't** replace real pharmacy confirmation/checkout flows with `window.confirm`, `window.alert`, or stacked payment popups.
