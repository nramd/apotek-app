# Design System Master File — Apotek Utama

> **LOGIC:** Referensi ringkas untuk seluruh UI operasional Apotek Utama (Next.js 16 + Tailwind CSS v4).
> Sinkron dengan `DESIGN.md` dan `.impeccable/design.json` (**Obsidian Frame & Crisp Indigo Canvas**, terinspirasi `referensi_design/design_ref1.png` & `referensi_design/design_ref2.png`).

---

**Project:** Apotek Utama — Sistem Manajemen & POS Farmasi  
**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 (`@theme inline`) · Lucide Icons  
**Design Dials:** Variance `4/10` (Structured Enterprise) · Motion `2/10` (Subtle `150ms`) · Density `7/10` (Spacious Operational Tables)

---

## 1. Semantic Color Tokens (`src/app/globals.css`)

| Role | Hex | CSS Variable | Usage |
|------|-----|--------------|-------|
| **Frame Obsidian** | `#141122` | `--color-frame` | Outer frame wrapping the rounded workspace shell |
| **Topbar Gradient** | `#1B1438` → `#24194D` | `--color-topbar` | Sticky `52px` dark top operational header |
| **Collapsible Light Rail** | `#F3F4F8` | `--color-rail` | `62px` icon-only rail & `252px` expanded sidebar drawer |
| **Rail Active Pill** | `#FFFFFF` | `--color-rail-active` | Active navigation pill inside expanded/collapsed rail |
| **Primary (Electric Indigo)** | `#673DE6` | `--color-primary` | Primary CTAs, active switches, active tab underlines |
| **Primary Hover** | `#562FD0` | `--color-primary-hover` | Hover state for primary indigo actions |
| **Primary Soft** | `#F1ECFE` | `--color-primary-soft` | Subtle indigo pill & active sub-item highlights |
| **Canvas Background** | `#F7F8FB` | `--color-background` | Rounded light operational workspace backdrop |
| **Surface / Card** | `#FFFFFF` | `--color-surface` | Cards, spacious tables, drawers, modals |
| **Surface Subtle** | `#F4F5F9` | `--color-surface-subtle` | Row hover & secondary recessed panels |
| **Heading Ink** | `#181926` | `--color-heading` | Page titles (`<h1>`) and key totals |
| **Foreground Ink** | `#1F2130` | `--color-foreground` | Primary body & numerical values |
| **Muted Text** | `#646980` | `--color-muted-foreground` | Subtitles, captions, table metadata |
| **Border Hairline** | `#E5E7F0` | `--color-border` | Crisp `1px` card & table dividers |
| **Border Strong** | `#D5D8E4` | `--color-border-strong` | Form inputs, secondary buttons, inactive switch tracks |
| **Focal Slab** | `#18142C` | `--color-slab` | Executive Omzet / Laba Bersih & POS Total Tagihan footer |
| **Destructive** | `#DC2626` | `--color-status-danger` | Void badges, errors, expired warnings |
| **Focus Ring** | `#673DE6` | `--color-ring` | `focus-visible:ring-2` for keyboard accessibility |

---

## 2. Typography (`next/font/local`)

- **UI Sans:** `Plus Jakarta Sans` (`--font-sans`) — tajam, modern, terbaca jelas untuk judul `24px` (`-0.02em`) maupun tabel padat informasi.
- **Monospace & Numerik Kode:** `JetBrains Mono` (`--font-mono`) — untuk SKU, barcode, no. faktur, no. struk, kode batch, kode EMR.
- **Aturan Angka:** Seluruh harga (`Rp`), stok, subtotal, dan tanggal memakai `tabular-nums`.

---

## 3. Layout Shell & Components

- **App Shell:**
  - Dark obsidian-violet topbar (`52px`) + rounded `16px` light cloud workspace shell (`#F7F8FB`).
  - Left collapsible sidebar: default `62px` icon-only rail (`design_ref1`), smoothly expanding on hover to a `252px` drawer with grouped categories and active white pills (`design_ref2`), plus optional pin-lock toggle.
- **Tables & Filters:**
  - Single-row filter bar: wide search input (`flex-1`, `h-10`) + dropdown filters on the right.
  - Spacious sortable tables (`TableContainer` + `SortableTh`) with `1px` `#E5E7F0` borders, pill badges (`StatusPill`, `Badge`), modern `<Switch />` toggles, and clean right-aligned actions.

---

## 4. Anti-Patterns & Accessibility Checklist

- **DILARANG:** Sisa hex gaya lama (`#f3f0ea`, `#fdfcfa`, `#1e4fd6`, `#177a52`, `#324b3f`), garis border satu sisi (`border-l-2`/`border-l-4`) pada kartu membulat, eyebrow kickers di atas judul, angka uang tanpa `tabular-nums`.
- **WAJIB:** Semua ikon menggunakan `lucide-react` (`aria-hidden="true"` bila dekoratif), tabel responsif (`overflow-x-auto`), `prefers-reduced-motion` dihormati, seluruh alur bisnis/validasi server & API tetap tidak berubah.
