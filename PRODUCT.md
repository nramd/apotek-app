# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Kasir Shift (`KASIR`):** Staf operasional depan yang menangani transaksi POS FEFO, pemindaian barcode, penerimaan/penebusan resep, manajemen sesi/shift kasir, retur penjualan, serta pencatatan penjualan tertolak.
- **Apoteker Penanggung Jawab (`APOTEKER`):** Mengelola operasional farmasi harian secara penuh — pelayanan resep & racikan, verifikasi obat keras/psikotropika/narkotika, penerimaan faktur PBF & surat pesanan, stock opname, pemusnahan kedaluwarsa, master katalog/rak/promo, laporan, serta analisis defecta/pareto/harga.
- **Pemilik Apotek (`OWNER`):** Mengawasi kinerja bisnis dan keuangan penuh — pembukuan terpisah Tunai vs QRIS/Bank/EDC, utang-piutang, penyesuaian harga massal, manajemen akun staf dalam batas kuota paket apotek, serta audit log aktivitas sensitif.
- **Administrator Platform SaaS (`isPlatformAdmin`):** Mengelola onboarding tenant apotek baru, paket langganan (`FREE_INTERNAL`, `STARTER`, `PRO`), masa aktif, status akses (`TRIAL`, `ACTIVE`, `PAST_DUE`, `SUSPENDED`), dan kuota pengguna (`maxUsers`) lintas tenant.

## Product Purpose

Sistem Manajemen & POS Apotek (Operate Mode) untuk operasional harian Apoteker, Kasir, dan Pemilik Apotek di Indonesia. Aplikasi ini menyatukan seluruh alur kerja apotek—mulai dari master data multi-satuan, pengadaan PBF, inventori FEFO, pelayanan resep & racikan, kasir POS cepat, hingga keuangan dan kepatuhan pelaporan—dimulai dari penggunaan internal pada satu apotek dan disiapkan berkembang menjadi platform SaaS multi-tenant.

## Positioning

Satu platform web operasional apotek end-to-end dengan keandalan transaksional dan regulasi farmasi Indonesia bawaan: alokasi batch stok FEFO atomik berbasis `SELECT ... FOR UPDATE`, perhitungan moneter dan konversi satuan eksak `Prisma.Decimal`, alur resep dan racikan anti-double-redeem, validasi pasien & dokter (SIP) untuk produk Narkotika/Psikotropika (SIPNAP), pemisahan pembukuan per kanal bayar (Tunai, QRIS dengan MDR, Transfer Bank, EDC), serta isolasi data multi-tenant (`apotekId`) dengan RBAC 3-peran dan audit log imutabel.

## Operating Context

- **Lingkungan Kerja Utama:** Desktop/laptop di meja kasir dan ruang apoteker (`1280px–1440px+`) untuk operasional shift panjang, didukung pemindaian barcode USB dan navigasi keyboard cepat di Kasir POS (`F1`–`F10`, `Ctrl+K`, `Ctrl+D`, `Shift+Enter`, `Esc`).
- **Dukungan Perangkat Tambahan:** Responsif untuk tablet/ponsel saat stock opname di rak gudang maupun pemantauan ringkasan oleh Pemilik Apotek.
- **Integrasi Perangkat Kasir:** Pencetakan struk thermal 58mm (target Iware C58XS via Web Serial, Web Bluetooth BLE GATT, maupun fallback cetak browser `58mm`), etiket obat, copy resep, serta cetak barcode produk.
- **Bahasa & Mata Uang:** 100% Bahasa Indonesia dengan format angka Indonesia, Rupiah (`Rp`), dan zona waktu lokal apotek (`WIB` / `+07:00`).

## Capabilities and Constraints

- **Cakupan Sistem Terbangun:** Next.js 16 (App Router + Cache Components), TypeScript, Tailwind CSS v4, dan PostgreSQL + Prisma ORM (`65` halaman pada `16` grup rute: `/`, `/dashboard/*`, `/kasir/*`, `/penjualan/*`, `/resep/*`, `/persediaan/*`, `/pembelian/*`, `/master/*`, `/promo/*`, `/keuangan/*`, `/laporan`, `/analisis/*`, `/pengaturan/*`, `/akun/keamanan`, `/admin/tenants`, `/login`; `90` API route; `65` model Prisma dan `29` enum; `17` direktori komponen di `src/components/`).
- **Batasan Perubahan UI/UX:** Seluruh perombakan UI/UX di masa mendatang wajib mempertahankan business logic, validasi Zod, API route handlers, kalkulasi `Prisma.Decimal`, alokasi FEFO, RBAC & subscription write-guards (`OWNER`/`APOTEKER`/`KASIR` dan mode read-only), serta struktur relasi database yang sudah ada—hanya lapisan presentasi, layout, ergonomika interaksi, dan komponen UI yang diperbarui.
- **Ketentuan Operasional Inti (`AGENTS.md`):** Pemisahan modul murni vs `server-only`, serialisasi `Decimal` sebagai string kanonik ke klien, serta pembungkusan pembacaan DB/`params`/`searchParams` di dalam `<Suspense>` untuk kompatibilitas `cacheComponents`.
- **Keputusan Produk yang Sengaja Dibiarkan Terbuka:**
  - Merek resmi SaaS belum diputuskan (aplikasi menampilkan nama apotek per-tenant dengan label sementara *"Apotek Utama"* pada instalasi awal).
  - Pembedaan fitur berbayar antar paket `STARTER` dan `PRO` di luar batas kuota `maxUsers` belum dikunci.
  - Integrasi payment gateway billing langganan otomatis belum ditetapkan.

## Brand Commitments

- **Nama & Bahasa:** Menggunakan nama apotek aktif per-tenant (tanpa mengikat satu merek SaaS permanen); seluruh copy antarmuka, label form, pesan error, dan dokumen cetak berbahasa Indonesia.
- **Batasan Visual & Ergonomika yang Ditetapkan:**
  - Mode **Operate**: kejelasan pemindaian, ketegasan hierarki visual, dan konsistensi operasional lebih diutamakan daripada hiasan dekoratif (patokan kualitas ergonomika setara Apotek Digital, Linear, dan Square POS).
  - Kanvas terang netral lembut (`#F7F8FB`) dengan kartu putih bersih (`#FFFFFF`) berborder tipis `1px` di dalam bingkai frame atas gelap (`#1B1438`) dan aksen primer indigo (`#673DE6`).
  - Wajib `tabular-nums` pada seluruh nominal harga, HPP, margin, kuantitas stok, dan angka tabel.
  - Lencana (*badge*) semantik yang konsisten di seluruh halaman untuk status stok menipis (*defecta*), batch mendekati kedaluwarsa (FEFO), dan golongan obat (`BIASA`, `BEBAS_TERBATAS`, `KERAS`, `PSIKOTROPIKA`, `NARKOTIKA`, `ALKES`, `LAINNYA`).

## Evidence on Hand

- Kode aplikasi produksi lengkap dan terverifikasi: `src/app/`, `src/components/ui/`, `src/components/layout/`, `src/components/selling/kasir-pos.tsx`, dan `src/server/`.
- Skema basis data dan migrasi: `prisma/schema.prisma` beserta dokumentasi arsitektur di `AGENTS.md` dan `docs/riset/00-blueprint-database-apotek.md`.
- Dokumentasi operasional dan skrip produksi: `docs/devops-deployment.md`, `Dockerfile`, `docker-compose.yml`, serta skrip uji dan bootstrap di `scripts/`.
- Cakupan pengujian unit & audit statis: `18` file pengujian (`64` kasus uji lulus) di `src/lib/__tests__/`.
- **Ketidakhadiran yang Harus Dijaga:** Belum ada testimoni pelanggan eksternal, studi kasus apotek publik, angka SLA/uptime historis, maupun klaim sertifikasi komersial pihak ketiga—fakta tersebut tidak boleh dibuat-buat di antarmuka.

## Product Principles

1. **Presisi Farmasi & Keuangan di Atas Kecepatan Semu:** Data harga, konversi satuan, batch kedaluwarsa (FEFO), resep, dan buku kas harus selalu terbaca tegas dan sejajar (`tabular-nums`) untuk mencegah salah ambil obat maupun salah hitung pembayaran.
2. **Kecepatan Tangan Operator Selama Shift:** Alur kerja paling sering—terutama Kasir POS, penerimaan resep, dan pencarian SKU—harus ramah keyboard, rendah gesekan klik, dan nyaman dipindai berjam-jam tanpa kelelahan mata.
3. **Sinyal Risiko yang Konsisten di Setiap Permukaan:** Peringatan stok menipis (defecta), kedaluwarsa dekat (FEFO), golongan obat berisiko tinggi (Keras/Psikotropika/Narkotika), status sesi kasir, dan mode langganan read-only wajib menggunakan bahasa visual dan lencana yang seragam di mana pun muncul.
4. **Satu Inti Logika yang Terlindungi:** Perubahan tampilan dan alur interaksi tidak boleh mengorbankan validasi server, isolasi multi-tenant, maupun batasan hak akses peran (`OWNER`, `APOTEKER`, `KASIR`).

## Accessibility & Inclusion

- Kenyamanan visual untuk penggunaan shift panjang (permukaan lembut, kontras teks yang jelas tanpa silau berlebih).
- Dukungan penuh operasi keyboard di Kasir POS (`F1`–`F10`, `Ctrl+K`, `Ctrl+D`, `Shift+Enter`, `Esc`) dan penghormatan `prefers-reduced-motion`.
