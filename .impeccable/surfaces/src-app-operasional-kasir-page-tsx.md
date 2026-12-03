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

THESIS: Satu meja kerja split-pane presisi ala Square POS × Linear di mana pemindaian barcode, pilihan satuan, verifikasi batch FEFO, keranjang, dan pelunasan Tunai/QRIS/Transfer tuntas di atas lipatan layar tanpa modal bertumpuk.
OWN-WORLD: Permukaan soft neutral (#f4f5f4 dan #fafbfa, nol putih/hitam murni menyilaukan) dengan garis rambut netral (#e2e5e3), aksen operasional emerald (#177a52), blok total kontras tinggi (#15221c / #f8faf9), tipografi Plus Jakarta Sans + JetBrains Mono `tabular-nums`, serta lencana semantik seragam (defecta, FEFO ED, golongan obat termasuk pembedaan tegas Narkotika).
STORY: Kasir masuk ke `/kasir` dengan kursor langsung siap di kolom scan, menelusuri obat dengan panah `↑/↓ + Enter` atau 1-klik chip satuan jual sambil melihat batch FEFO terdekat, lalu menyelesaikan pelunasan instan lewat pecahan Tunai pas atau 1-klik QRIS/Transfer di footer kontras tinggi.
FIRST VIEWPORT: Split-pane proporsional (`minmax(0,1.3fr) : 440px`) mengisi viewport `1280×800`; kiri berisi search `autoFocus` + tab `Katalog Obat | Tebus Resep | Paket Bundling` + daftar obat multi-satuan dan batch FEFO; kanan berisi baris identitas ringkas, daftar keranjang ber-scroll, penyesuaian biaya collapsible, segmented kanal bayar cepat, dan sticky total footer dengan tombol dominan `Bayar · F2`.
FORM: Dual split-pane workstation (urutan #3 dari daftar kandidat, menggantikan panel bertumpuk tiga dan checkout terbalik); referensi seed `seed:8385da16facb71d2`.
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
