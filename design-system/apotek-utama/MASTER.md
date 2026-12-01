# Design System Master File — Apotek Utama

> **LOGIC:** Referensi utama untuk seluruh UI operasional Apotek Utama (Next.js 16 + Tailwind CSS v4).
> Menggabungkan panduan `ui-ux-pro-max` (Data-Dense Dashboard + Minimalism & Swiss Style + WCAG AA >= 4.5:1 + semantic CSS tokens) dengan identitas visual dari `referensi_design/` (Cobalt Blue Chrome + Clinical Teal CTA + High-Density Pharmacy POS & ERP).

---

**Project:** Apotek Utama — Sistem Manajemen & POS Farmasi  
**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 (`@theme inline`) · Lucide Icons  
**Design Dials:** Variance `4/10` (Structured Enterprise) · Motion `2/10` (Subtle `150ms`) · Density `8/10` (Dense / Operational)

---

## 1. Semantic Color Tokens (`src/app/globals.css`)

| Role | Hex | CSS Variable | Usage |
|------|-----|--------------|-------|
| **Chrome Primary (Light Mint)** | `#E3F5EC` | `--color-chrome` | Sidebar rail, top header bar, POS bottom bar |
| **Chrome Deep** | `#C7EAD9` | `--color-chrome-deep` | Hover / secondary surface on chrome |
| **Chrome Border** | `#ADDCC4` | `--color-chrome-border` | Chrome hairline border |
| **Chrome Ink** | `#104930` | `--color-chrome-ink` | Primary text on light mint chrome |
| **Chrome Muted** | `#2E6D51` | `--color-chrome-muted` | Secondary text on light mint chrome |
| **Action Primary (Pharmacy Green)** | `#177A52` | `--color-primary` | Primary CTA (`Bayar`, `Produk Baru`, `+ Tambah`) |
| **Action Primary Hover** | `#126140` | `--color-primary-hover` | Hover state primary CTA |
| **Canvas Background** | `#F5FBF8` | `--color-background` | Main operational workspace background |
| **Surface / Card** | `#FFFFFF` | `--color-surface` | Cards, tables, modals, floating active sidebar group |
| **Surface Subtle** | `#F1F9F5` | `--color-surface-subtle` | Table headers, hover rows, inset panels |
| **Foreground Ink** | `#0F291E` | `--color-foreground` | Primary body & numerical values |
| **Heading Forest Green** | `#125236` | `--color-heading` | Page titles (`<h1>`) and dashboard section headings |
| **Muted Text** | `#4C6B5C` | `--color-muted-foreground` | Captions, table metadata, helper hints |
| **Border Hairline** | `#DBECE3` | `--color-border` | Card hairlines, table dividers, form inputs |
| **Destructive** | `#DC2626` | `--color-destructive` | Void badges, errors, expired warnings |
| **Focus Ring** | `#177A52` | `--color-ring` | `focus-visible:ring-2` for keyboard accessibility |

### KPI Icon Pastel Tones
- **Teal / Emerald:** `bg-emerald-50 text-emerald-700 border-emerald-100`
- **Cobalt / Sky:** `bg-sky-50 text-sky-700 border-sky-100`
- **Amber / Peach:** `bg-amber-50 text-amber-700 border-amber-100`
- **Rose / Red:** `bg-rose-50 text-rose-700 border-rose-100`
- **Indigo / Violet (SIPNAP only):** `bg-indigo-50 text-indigo-700 border-indigo-100`

---

## 2. Typography (`next/font/google`)

- **UI Sans:** `Plus Jakarta Sans` (`--font-sans`) — tajam, modern, terbaca jelas untuk label medis/Indonesia padat informasi.
- **Monospace & Numerik Kode:** `JetBrains Mono` (`--font-mono`) — untuk SKU, barcode, no. faktur, no. struk, kode batch, kode EMR.
- **Aturan Angka:** Seluruh harga (`Rp`), stok, subtotal, dan tanggal memakai `tabular-nums`.

---

## 3. Layout Shell & Elevation

- **App Shell:**
  - Sidebar kiri lebar `244px` (`bg-chrome` `#1E50B5`), dilengkapi kotak pencarian menu di kiri atas, branding apotek, serta grup navigasi di mana grup/halaman aktif ditampilkan dalam **kartu putih mengambang** (`bg-white rounded-xl shadow-sm`).
  - Header topbar tinggi `52px` (`bg-chrome` menyatu dengan sidebar) menampilkan toggle sidebar mobile/desktop, `Kode Sesi`, `Gudang Aktif`, `Pengguna/Apoteker`, dan status sesi kasir (`WIB`).
- **Elevation & Radius:**
  - Cards: `rounded-xl bg-white border border-slate-200/80 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]`
  - Inputs & Buttons: `rounded-lg`, tinggi standar `h-9` (dense `h-8` di tabel/toolbar), `focus-visible:ring-2 focus-visible:ring-ring`.
  - Tabel: Header putih/sangat terang dengan `text-[11px] font-semibold uppercase tracking-wider text-slate-500`, pembatas baris tipis `divide-slate-100`, selalu dibungkus `overflow-x-auto`.

---

## 4. Anti-Patterns & Accessibility Checklist

- **DILARANG:** Gradien AI ungu-pink, sidebar hitam polos kaku tanpa hierarki, angka uang tanpa `tabular-nums`, tombol aksi tanpa `cursor-pointer` atau `focus-visible`, teks abu-abu terlalu pudar (< 4.5:1).
- **WAJIB:** Semua ikon menggunakan `lucide-react` (`aria-hidden="true"` bila dekoratif), tabel responsif (`overflow-x-auto`), `prefers-reduced-motion` dihormati, seluruh alur bisnis/validasi server & API tetap tidak berubah.
