---
version: 1
slug: "src-app-operasional-kasir-page-tsx"
primary_target: "src/app/(operasional)/kasir/page.tsx"
related_targets: ["src/components/selling/kasir-pos.tsx"]
---

# Surface Brief — Kasir / POS FEFO (`/kasir`)

- **Route:** `/kasir` (`src/app/(operasional)/kasir/page.tsx`, `src/components/selling/kasir-pos.tsx`)
- **Mode:** Operate (Desktop shift-work workstation `1280px–1440px+`, responsive mobile/tablet fallback)
- **Users:** Kasir Shift (`KASIR`), Apoteker (`APOTEKER`), Pemilik (`OWNER`)

## Direction contract

THESIS: Satu meja kerja split-pane presisi di mana pemindaian barcode, pilihan satuan, verifikasi batch FEFO, keranjang, dan pelunasan Tunai/QRIS/Transfer tuntas di atas lipatan layar tanpa modal bertumpuk.
OWN-WORLD: Kanvas terang `#F7F8FB` dengan panel kerja putih bersih `#FFFFFF` berborder tipis `1px` (`#E5E7F0`), aksen operasional Electric Indigo (`#673DE6` / hover `#562FD0`), blok settlement kontras tinggi obsidian (`#18142C` / `#F8F9FC`), tipografi Plus Jakarta Sans + JetBrains Mono `tabular-nums`, serta lencana semantik seragam (defecta, FEFO ED, golongan obat termasuk pembedaan tegas Narkotika).
STORY: Kasir masuk ke `/kasir` dengan kursor langsung siap di kolom scan, menelusuri obat dengan panah `↑/↓ + Enter` atau 1-klik chip satuan jual sambil melihat batch FEFO terdekat, lalu menyelesaikan pelunasan instan lewat pecahan Tunai pas atau 1-klik QRIS/Transfer di footer kontras tinggi.
FIRST VIEWPORT: Split-pane proporsional (`minmax(0,1.28fr) : 430px`) mengisi viewport di dalam shell membulat; kiri berisi search `autoFocus` + tab `Katalog Obat | Tebus Resep | Paket Bundling` + daftar obat multi-satuan dan batch FEFO; kanan berisi baris identitas ringkas, daftar keranjang ber-scroll, penyesuaian biaya collapsible, segmented kanal bayar cepat, dan sticky total footer obsidian dengan tombol dominan `Bayar · F2` indigo.
FORM: Obsidian Frame & Crisp Indigo Canvas; seed: none (pinned) — "referensi_design/design_ref1.png & design_ref2.png"
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
