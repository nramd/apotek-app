<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Aturan Arsitektur Apotek (`docs/riset/00-blueprint-database-apotek.md`)

Aplikasi ini menggunakan **Next.js 16 (App Router, TypeScript, Tailwind CSS)** dan **PostgreSQL + Prisma ORM**. Seluruh implementasi backend/API wajib mematuhi aturan berikut:

### 1. Tipe Data Eksak (`Decimal`) & Validasi Server-Side
- **Jangan gunakan `number`/floating-point JS** untuk nominal uang, pajak, HPP, atau konversi satuan. Selalu gunakan `Prisma.Decimal`:
  - Nominal uang: `@db.Decimal(18, 2)`
  - Kuantitas, HPP (`cogsValue`/`unitCost`), & nilai pajak baris/DPP: `@db.Decimal(18, 4)`
  - Rasio konversi satuan (`dividend`, `divisor`) & pajak per unit: `@db.Decimal(18, 6)`
  - Persentase pajak/diskon: `@db.Decimal(5, 2)`
- **Jangan percaya kalkulasi harga/rasio dari klien.** Ambil `PackagingUnit` dan `PriceSellTier` dari DB di server:
  - `baseQty = qty * (dividend / divisor)`
  - `cogsValue = netUnitBuyPrice / (dividend / divisor)`
  - Verifikasi `minQty` pada `PriceSellTier` untuk penentuan harga grosir vs dasar.
- **Pajak Pembelian:** Simpan eksplisit `unitTaxValue` (per 1 unit beli) dan `lineTaxValue = unitTaxValue * qty`. Untuk `TAX_INCLUDED`: `dpp = subtotal / (1 + taxPercentage / 100)` dan `lineTaxValue = subtotal - dpp`.

### 2. Alokasi Stok FEFO & Transaksi Atomik (`SELECT ... FOR UPDATE`)
- Seluruh transaksi mutasi stok (pembelian, POS, penebusan resep, void) **wajib** berjalan di dalam `prisma.$transaction(async (tx) => { ... })`.
- Saat pemotongan stok (`POST /api/selling`), pilih batch secara otomatis (FEFO) dengan mengunci baris `StockLot` memakai `tx.$queryRaw`:
  ```sql
  SELECT id, "qtyRemaining", "unitCost", "expireDate"
  FROM "StockLot"
  WHERE "apotekId" = $1 AND "productId" = $2 AND "warehouseId" = $3 AND "qtyRemaining" > 0
  ORDER BY "expireDate" ASC, "suppliedAt" ASC
  FOR UPDATE;
  ```
- **Split-Lot:** Jika `baseQty` melebihi sisa lot pertama, habiskan lot terdekat ED lalu lanjut ke lot berikutnya; buat `StockMutation` terpisah per lot dan akumulasikan HPP aktual ke `SaleItem.cogsTotal`.
- **Validasi Stok & ED:** Tolak transaksi (`409 Conflict`) bila total `qtyRemaining < baseQty`, dan wajibkan konfirmasi bila `expireDate <= today` saat `ignoreMinimumEdWarning === false`.
- **Ledger Imutabel:** `StockMutation` bersifat *append-only*. Dilarang melakukan `DELETE` fisik pada `SaleInvoice`, `PurchaseInvoice`, atau `StockMutation`; pembatalan (`void`) wajib membuat `StockMutation` dan `LedgerEntry` pembalik.

### 3. Pelayanan Resep, Racikan & Validasi Narkotika/Psikotropika (SIPNAP)
- **Pemisahan Draft Resep vs Pemotongan Stok:** Pembuatan `ConcoctionTemplate`, `PrescriptionFile`, dan `Prescription` (`OPEN`) **tidak boleh mengurangi stok**. Pemotongan stok hanya terjadi sekali saat checkout di `POST /api/selling` (`PRESCRIPTION_OUT`).
- **Anti-Double-Redeem:** Saat checkout menyertakan `prescriptionIds`, kunci baris `Prescription` dengan `FOR UPDATE`, pastikan `handlingStatus === 'OPEN'`, lalu ubah ke `'CLOSED'` secara atomik dalam transaksi yang sama.
- **Ekspansi Racikan & Biaya Jasa:** Hitung kebutuhan bahan racikan `consumedQty = concoction.qty * component.qty` (konversi ke satuan dasar lalu alokasi FEFO). Pastikan `priceEmbalase` dan `priceService` tidak terhitung ganda (*double-count*) antara level `Prescription` dan header `SaleInvoice`.
- **Wajib Validasi Narkotika & Psikotropika:** Jika `SaleInvoice` atau `Prescription` (termasuk bahan di `PrescriptionConcoctionComponent`) memuat produk berklasifikasi `NARKOTIKA` atau `PSIKOTROPIKA`, **wajib** terisi `customerId` dan `physicianId` dengan `customer.name`, `customer.address`, `physician.name`, `physician.address`, dan `physicianProfile.sip` tidak kosong (tolak `400 Bad Request` bila belum lengkap).

### 4. Isolasi Tenant & Sesi Kasir
- Seluruh query dan mutasi wajib terikat pada `apotekId`.
- Saat membuat pasien (`ContactType.CUSTOMER`), isi `CustomerProfile.apotekId` sama dengan `Contact.apotekId` untuk menjaga keunikan `@@unique([apotekId, medicalRecordCode])` dan `@@unique([apotekId, contactCode])`.
- Tolak transaksi POS jika `CashierSession.isClosed === true` (kecuali ada izin eksplisit `ignoreClosedSessionId`) serta abaikan entri `payments[]` bernilai `0`.

### 5. Konvensi Kode & Next.js 16 (`cacheComponents`)
- **Pemisahan Modul:** Utilitas murni (`src/lib/decimal.ts`, `src/lib/currency.ts`, `src/lib/validation/*`) aman di-import oleh Client Component; modul DB & mutasi (`src/lib/prisma.ts`, `src/lib/apotek-context.ts`, `src/server/*`) wajib memakai `import "server-only"`.
- **Serialisasi `Decimal`:** Server Component dan API Route Handler mengirim nilai `Decimal` ke klien sebagai `string` kanonik (via DTO), tidak pernah objek `Prisma.Decimal` mentah atau `number`.
- **`Suspense` Wajib dengan `cacheComponents: true`:** Setiap Server Component yang membaca database, `params`, atau `searchParams` wajib berada di dalam `<Suspense>` agar `next build` tidak gagal dengan *blocking-route*.
- **Mutasi & Respons API:** Mutasi klien memanggil Route Handler `/api/*` lalu `router.refresh()`. Respons sukses memakai `{ data }` (atau `{ data, meta }`); error memakai `{ error: { code, message, fieldErrors? } }` lewat `handleRouteError`.
- **Penomoran Atomik:** Gunakan `nextSequence(tx, apotekId, key)` pada `DocumentSequence` untuk kode otomatis (`CUS`, `EMR`, `SIN-...`).


