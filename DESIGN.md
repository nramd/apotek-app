---
name: Apotek Utama Design System
description: Dark obsidian-violet top frame, rounded light cloud workspace shell, collapsible mist-gray icon-rail and expanded drawer sidebar, crisp white 1px-bordered cards and spacious sortable tables, electric indigo interactive anchors, tabular numerals, and unambiguous pharmacy regulatory semantics.
colors:
  primary-indigo: "#673DE6"
  primary-indigo-deep: "#562FD0"
  primary-indigo-soft: "#F1ECFE"
  primary-indigo-border: "#D5C7FA"
  primary-foreground: "#FFFFFF"
  frame-obsidian: "#141122"
  topbar-obsidian: "#1B1438"
  topbar-obsidian-end: "#24194D"
  topbar-elevated: "#2A2150"
  topbar-border: "#33295E"
  topbar-ink: "#F8F9FC"
  topbar-muted: "#B8B3D1"
  rail-mist: "#F3F4F8"
  rail-elevated: "#FFFFFF"
  rail-hover: "#E9EBF2"
  rail-active: "#FFFFFF"
  rail-border: "#E4E6EF"
  rail-ink: "#1D1E2C"
  rail-muted: "#63687D"
  rail-accent: "#673DE6"
  canvas-cloud: "#F7F8FB"
  surface-white: "#FFFFFF"
  surface-subtle: "#F4F5F9"
  surface-muted: "#ECEEF4"
  border-hairline: "#E5E7F0"
  border-strong: "#D5D8E4"
  ink-heading: "#181926"
  ink-primary: "#1F2130"
  ink-secondary: "#474B60"
  ink-muted: "#646980"
  ink-quiet: "#72778F"
  slab-obsidian: "#18142C"
  slab-elevated: "#251F42"
  slab-border: "#322B56"
  slab-ink: "#F8F9FC"
  slab-muted: "#B8B3D1"
  semantic-emerald: "#16803C"
  semantic-emerald-soft: "#ECFDF3"
  semantic-narkotika: "#991B1B"
  semantic-psikotropika: "#6D28D9"
  semantic-danger: "#DC2626"
  semantic-danger-soft: "#FEF2F2"
  semantic-fefo-amber: "#B45309"
  semantic-fefo-soft: "#FFFBEB"
  semantic-info: "#0369A1"
  semantic-info-soft: "#F0F9FF"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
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
  md: "10px"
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
    backgroundColor: "{colors.primary-indigo}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.primary-indigo-deep}"
  button-secondary:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
    height: "38px"
  button-outline-primary:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.primary-indigo}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
    height: "38px"
  button-terminal-action:
    backgroundColor: "{colors.primary-indigo}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "40px"
  chip-unit:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  input-search:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
  card-panel:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.card}"
    padding: "16px"
  card-total-slab:
    backgroundColor: "{colors.slab-obsidian}"
    textColor: "{colors.slab-ink}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: Apotek Utama

## Overview

**Visual Direction: "Obsidian Frame & Crisp Indigo Canvas"**

Apotek Utama pairs a deep obsidian-violet top frame (`#141122` / `#1B1438`–`#24194D`) with a rounded light cloud workspace shell (`#F7F8FB`), a collapsible mist-gray left sidebar (`#F3F4F8` switching seamlessly between a `62px` icon-only rail and a `252px` drawer with active white pills and grouped sub-menus), and crisp white `1px`-bordered operational cards and spacious tables (`#FFFFFF` with `#E5E7F0` hairlines).

Primary interactive actions use **Electric Indigo** (`#673DE6`, hover `#562FD0`), while **Botanical Emerald** (`#16803C`), **FEFO Amber** (`#B45309`), **Dispensary Rose/Crimson** (`#DC2626` / `#991B1B`), **Psikotropika Violet** (`#6D28D9`), and **Info Cerulean** (`#0369A1`) stay strictly reserved for financial profitability, active cashier shift health, FEFO expiry alerts, stock defecta, and Indonesian pharmacy regulatory classifications.

## Colors

### Frame, Shell & Collapsible Sidebar
- **Obsidian Top Frame** (`#141122`, header gradient `#1B1438` → `#24194D`, elevated `#2A2150`, border `#33295E`, ink `#F8F9FC`): Sticky `52px` top operational header cradling the rounded light workspace shell.
- **Collapsible Mist Rail** (`#F3F4F8`, active white pill `#FFFFFF`, hover `#E9EBF2`, border `#E4E6EF`, ink `#1D1E2C`, muted `#63687D`): `62px` icon-only rail by default on desktop (`design_ref1`), expanding smoothly to a `252px` overlay drawer on hover (`design_ref2`) or docking in-flow when pinned by the operator.
- **Cloud Canvas** (`#F7F8FB`): Soft neutral workspace ground inside the rounded shell (`rounded-[16px]`).
- **Crisp White Surface** (`#FFFFFF`): Elevated cards, tables, modals, drawers, and POS panes framed by subtle `1px` borders (`#E5E7F0`).
- **Surface Subtle / Muted** (`#F4F5F9` / `#ECEEF4`): Provenance bands, recessed segmented tabs, and subtle hover tints.

### Primary & High-Contrast Anchor
- **Electric Indigo** (`#673DE6`, hover `#562FD0`, soft `#F1ECFE`, border `#D5C7FA`, ink `#FFFFFF`): Primary CTAs, active toggles, active tabs, outline-primary secondary buttons (`Perpanjang`, `Transfer`), and focus rings.
- **Dark Obsidian Focal Slab** (`#18142C`, elevated `#251F42`, border `#322B56`, ink `#F8F9FC`): Strictly reserved for executive Omzet / Laba Bersih / Aset Stok summary slabs and the sticky POS `Total Tagihan` settlement footer.

### Clinical & Regulatory Semantics
- **Botanical Emerald** (`#16803C` / soft `#ECFDF3`): Active cashier session (`Buka sejak`), active status check pills (`Aktif`), stock-safe (`Tersedia`), gross/net profit metrics, and stock inflow deltas.
- **Narkotika Crimson** (`#991B1B` + `#B91C1C` indicator dot): Exclusively for `NARKOTIKA` classifications and SIPNAP compliance blockers.
- **Psikotropika Violet** (`#6D28D9` / soft `#F3E8FF`): Distinct pill styling for `PSIKOTROPIKA` items.
- **Dispensary Crimson Rose** (`#DC2626` / soft `#FEF2F2`): Zero-stock alerts (`Habis`), overdue payables, void badges, and `OBAT_KERAS` / `OOT` badges.
- **FEFO Amber** (`#B45309` / soft `#FFFBEB`): Near-expiry alerts (`<= 90` days), low stock (`Menipis`), and `PREKURSOR` classifications.
- **Info Cerulean** (`#0369A1` / soft `#F0F9FF`): `BEBAS_TERBATAS`, open PO/prescription counts, and informational statuses.

## Typography & Numerals

- **Primary UI Font:** Self-hosted `Plus Jakarta Sans` (`next/font/local`) across page headlines (`24px` bold `-0.02em`), titles, form labels, and spacious table cells.
- **Mono & Data Font:** Self-hosted `JetBrains Mono` (`next/font/local`) for SKU codes, FEFO batch identifiers, session codes, invoice numbers, and shortcut keycaps (`F1`–`F10`).
- **Universal `tabular-nums`:** Every currency figure, margin percentage, batch expiry date, stock quantity, and conversion ratio enforces `font-variant-numeric: tabular-nums`.

## Elevation, Shapes & Signature Moves

- **Crisp `1px` Border Cards (`.erp-card`):** `border-radius: 14px`, `1px solid #E5E7F0`, and subtle `0 1px 2px rgb(16 18 35 / 0.03)` — letting generous whitespace and clean borders establish hierarchy without heavy shadows.
- **Single-Row Filter Toolbar (`FilterToolbar`):** Wide search bar (`flex-1`, `h-10`) paired horizontally with compact filter dropdowns on the right.
- **Spacious Sortable Tables (`TableContainer` + `SortableTh`):** Clean white column headers with dual sort arrows, generous row padding, status pill badges (`StatusPill`), modern pill `<Switch />` toggles, and clean outline-indigo secondary + tertiary action buttons on the right.
- **Single Inset Select Chevron:** Global CSS hides native Chromium/WebKit arrows and `::picker-icon` and draws one crisp inset SVG chevron (`right 0.75rem`, `pr-9`).
- **Severity Indicators Without One-Sided Borders:** Critical defecta, near-expiry, and risk rows signal severity via leading indicator dots and soft semantic row tints rather than one-sided vertical bar strips.

## Do's and Don'ts

### Do:
- **Do** use centralized CSS custom properties / Tailwind semantic tokens (`bg-frame`, `bg-topbar`, `bg-rail`, `bg-background`, `bg-surface`, `text-heading`, `bg-primary`, `text-status-success`) across every surface.
- **Do** keep `whitespace-nowrap` on status/expiry `Badge` pills and inline KPI links so batch metadata and short actions never split awkwardly mid-pill.
- **Do** preserve `tabular-nums` on every price, stock badge, percentage, and receipt calculation.

### Don't:
- **Don't** leave legacy warm-linen/cobalt or sage hexes (`#f3f0ea`, `#fdfcfa`, `#1e4fd6`, `#177a52`, `#324b3f`) on operational surfaces.
- **Don't** use one-sided `border-l-2`/`border-l-4` bars on rounded boxes or eyebrow kickers above section headings.
- **Don't** replace real pharmacy confirmation/checkout flows with `window.confirm`, `window.alert`, or stacked payment popups.
