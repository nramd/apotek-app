# Cetak Biru Arsitektur Database & Backend Sistem Manajemen Apotek (PostgreSQL + Prisma ORM)

Dokumen ini merupakan sintesis arsitektural dari seluruh hasil *reverse engineering* pada:
- [01-master-produk.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/01-master-produk.md)
- [02-kontak-supplier.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/02-kontak-supplier.md)
- [03-pembelian-stok.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/03-pembelian-stok.md)
- [04-penjualan-pos.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/04-penjualan-pos.md)
- [05-pelayanan-resep.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/05-pelayanan-resep.md)
- [06-checkout-resep-opname.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/06-checkout-resep-opname.md)

### Prinsip Transformasi Arsitektur
Sistem sumber menggunakan kombinasi Firebase RTDB + Elasticsearch (dokumen denormalisasi dengan *marginally-aggregated maps* `stock.values/warehouseIds/expireDates/batchCodes`, snapshot objek berulang di `categories[]`, `physician`, `customer`, dan penghapusan key bernilai `null`). Untuk sistem baru berbasis **PostgreSQL + Prisma ORM + Next.js API**, desain diubah menjadi model **relasional ternormalisasi (3NF)** dengan prinsip:
1. **Aritmetika Eksak:** Semua nominal uang (`Decimal(18, 2)`), nilai pajak (`Decimal(18, 4)`), dan rasio satuan (`dividend` / `divisor`) bebas dari galat *floating-point*.
2. **Stok Berbasis Lot + Ledger Imutabel:** Menggantikan struktur agregat terpisah `stock` dengan tabel `StockLot` (sumber kebenaran FEFO & HPP) dan `StockMutation` (buku besar mutasi keluar/masuk yang tidak pernah di-overwrite).
3. **Kontak Supertype/Subtype:** Mempertahankan desain kontak terpadu (`Contact` dengan `contactType`) seperti yang teramati pada `ad-prod-master-contact-default`, namun memisahkan atribut spesifik ke tabel profil (`SupplierProfile`, `CustomerProfile`, `PhysicianProfile`) agar bebas dari kolom `NULL` berlebih.
4. **Audit Snapshot pada Transaksi:** Dokumen transaksi (`PurchaseInvoiceItem`, `SaleItem`, `Prescription`) tetap menyimpan harga, rasio satuan, dan HPP historis saat transaksi terjadi sehingga perubahan master di masa depan tidak merusak laporan historis.

---

## 1. Diagram ERD (Entity Relationship Diagram)

```mermaid
erDiagram
    Apotek ||--o{ Warehouse : has
    Apotek ||--o{ CashierSession : opens
    Apotek ||--o{ Tax : configures
    Apotek ||--o{ Category : owns
    Apotek ||--o{ Product : owns
    Apotek ||--o{ Contact : owns
    Apotek ||--o{ ConcoctionTemplate : owns

    Warehouse ||--o{ RackLocation : contains
    Warehouse ||--o{ StockLot : stores
    Warehouse ||--o{ PurchaseInvoice : receives
    Warehouse ||--o{ SaleInvoice : fulfills

    Category }o--o{ Product : "via ProductCategory"
    RackLocation ||--o{ Product : locates
    Tax ||--o{ Product : taxes

    Product ||--o{ PackagingUnit : defines
    Product ||--o{ PriceSellTier : prices
    Product ||--o{ PriceBuyHistory : tracks
    Product ||--o{ StockLot : holds
    Product ||--o{ StockMutation : logs

    Contact ||--o| SupplierProfile : "if SUPPLIER"
    Contact ||--o| CustomerProfile : "if CUSTOMER"
    Contact ||--o| PhysicianProfile : "if PHYSICIAN"

    Contact ||--o{ PurchaseInvoice : supplies
    PurchaseInvoice ||--|{ PurchaseInvoiceItem : contains
    PurchaseInvoice ||--o{ PurchaseInvoiceTax : summarizes
    PurchaseInvoiceItem ||--o| StockLot : creates

    StockLot ||--o{ StockMutation : mutates

    ConcoctionTemplate ||--|{ ConcoctionIngredient : comprises
    Product ||--o{ ConcoctionIngredient : used_in

    Contact ||--o{ PrescriptionFile : "patient / doctor"
    PrescriptionFile ||--|{ PrescriptionFileItem : lists
    PrescriptionFile ||--o{ Prescription : redeems

    Contact ||--o{ Prescription : "patient / doctor"
    Prescription ||--o{ PrescriptionItem : non_racik
    Prescription ||--o{ PrescriptionConcoction : racik
    ConcoctionTemplate ||--o{ PrescriptionConcoction : instantiates
    PrescriptionConcoction ||--|{ PrescriptionConcoctionComponent : consumes

    SaleInvoice ||--o{ SaleItem : sells
    SaleInvoice ||--|{ SalePayment : paid_by
    SaleInvoice ||--o{ StockMutation : deducts
    Prescription ||--o{ SaleItem : linked_to
    PackagingUnit ||--o{ SaleItem : unit_used
    PriceSellTier ||--o{ SaleItem : tier_applied

    Apotek ||--o{ LedgerEntry : posts
    PurchaseInvoice ||--o{ LedgerEntry : generates
    SaleInvoice ||--o{ LedgerEntry : generates
```

---

## 2. Skema Lengkap Prisma (`schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================================================
// ENUMS
// ============================================================================

enum DrugClassification {
  BIASA      // Obat bebas / umum ("biasa")
  BEBAS_TERBATAS
  KERAS
  PSIKOTROPIKA
  NARKOTIKA
  ALKES
  LAINNYA
}

enum PriceSellType {
  AUTOMATIC
  MANUAL
}

enum PriceChannel {
  OFFLINE
  ONLINE
}

enum SalesCommissionType {
  NONE
  PERCENTAGE
  FIXED
}

enum ContactType {
  SUPPLIER
  CUSTOMER
  PHYSICIAN
}

enum Sex {
  L
  P
}

enum PaymentMethod {
  TUNAI
  KREDIT
  QRIS
  TRANSFER
  DEBIT
}

enum DiscountType {
  PERCENT
  FIXED
}

enum TaxType {
  TAX_INCLUDED
  TAX_EXCLUDED
  NO_TAX
}

enum StockMutationType {
  PURCHASE_IN
  SALE_OUT
  PRESCRIPTION_OUT
  SALE_RETURN_IN
  PURCHASE_RETURN_OUT
  OPNAME_ADJUSTMENT
}

enum PrescriptionFileHandlingStatus {
  NOT_YET_REDEEMED
  PARTIALLY_REDEEMED
  FULLY_REDEEMED
}

enum PrescriptionHandlingStatus {
  OPEN
  CLOSED
  CANCELLED
}

enum PaymentChannelId {
  PETTYCASH
  CREDIT
  QRIS
  BANK_TRANSFER
  EDC
}

enum LedgerReferenceType {
  PURCHASE_INVOICE
  SALE_INVOICE
  STOCK_ADJUSTMENT
}

// ============================================================================
// TENANT, GUDANG, RAK, PAJAK & SESI KASIR
// ============================================================================

model Apotek {
  id        String   @id @default(cuid())
  code      String   @unique // Contoh: "qweqwr" (apotekId)
  name      String
  timezone  String   @default("+07:00")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  warehouses          Warehouse[]
  cashierSessions     CashierSession[]
  taxes               Tax[]
  categories          Category[]
  products            Product[]
  contacts            Contact[]
  customerProfiles    CustomerProfile[]
  concoctionTemplates ConcoctionTemplate[]
  prescriptionFiles   PrescriptionFile[]
  prescriptions       Prescription[]
  purchaseInvoices    PurchaseInvoice[]
  saleInvoices        SaleInvoice[]
  stockLots           StockLot[]
  stockMutations      StockMutation[]
  ledgerEntries       LedgerEntry[]
}

model Warehouse {
  id        String   @id @default(cuid())
  apotekId  String
  code      String?
  name      String   // Contoh: "Gudang Utama"
  isDefault Boolean  @default(false)
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  apotek           Apotek            @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  rackLocations    RackLocation[]
  stockLots        StockLot[]
  stockMutations   StockMutation[]
  purchaseInvoices PurchaseInvoice[]
  saleInvoices     SaleInvoice[]

  @@unique([apotekId, name])
  @@index([apotekId])
}

model RackLocation {
  id          String   @id @default(cuid())
  warehouseId String
  code        String   // Contoh: "key_rack_1"
  name        String   // Contoh: "Rak 1"
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  warehouse Warehouse @relation(fields: [warehouseId], references: [id], onDelete: Cascade)
  products  Product[]

  @@unique([warehouseId, code])
}

model Tax {
  id                     String   @id @default(cuid())
  apotekId               String
  code                   String   // Contoh: "ppn", "none"
  label                  String   // Contoh: "PPN", "Tanpa Pajak"
  percentage             Decimal  @db.Decimal(5, 2) // Contoh: 11.00
  accountPathForSales    String?
  accountPathForPurchase String?
  notes                  String?
  isActive               Boolean  @default(true)
  createdAt              DateTime @default(now())
  updatedAt              DateTime @updatedAt
  deletedAt              DateTime?

  apotek           Apotek            @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  products         Product[]
  purchaseItems    PurchaseInvoiceItem[]
  purchaseTaxes    PurchaseInvoiceTax[]
  saleItems        SaleItem[]

  @@unique([apotekId, code])
}

model CashierSession {
  id         String    @id @default(cuid())
  apotekId   String
  code       String    // Contoh: "B261127-01"
  openedById String
  openedAt   DateTime  @default(now())
  closedAt   DateTime?
  isClosed   Boolean   @default(false)

  apotek           Apotek            @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  purchaseInvoices PurchaseInvoice[]
  saleInvoices     SaleInvoice[]

  @@unique([apotekId, code])
  @@index([apotekId, isClosed])
}

// ============================================================================
// MASTER PRODUK, KATEGORI, MULTI-SATUAN & HARGA BERTINGKAT
// ============================================================================

model Category {
  id        String   @id @default(cuid())
  apotekId  String
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  apotek   Apotek            @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  products ProductCategory[]

  @@unique([apotekId, name])
}

model Product {
  id                     String              @id @default(cuid())
  apotekId               String
  name                   String
  productType            String              @default("Obat") // Contoh: "Obat"
  sku                    String?
  barcode                String?
  nie                    String?             // Nomor Izin Edar BPOM
  manufacturer           String?
  sediaan                String?             // Contoh: "500g"
  zatAktif               String?
  drugClassification     DrugClassification  @default(BIASA)
  isPrescriptionRequired Boolean             @default(false)
  indication             String?
  notes                  String?

  rackLocationId String?
  taxId          String?

  // Parameter harga & stok
  priceBuyRef            Decimal             @default(0) @db.Decimal(18, 2)
  priceHet               Decimal             @default(0) @db.Decimal(18, 2)
  priceSellType          PriceSellType       @default(AUTOMATIC)
  lastPriceSellUpdatedAt DateTime?
  salesCommissionType    SalesCommissionType @default(NONE)
  salesCommissionValue   Decimal             @default(0) @db.Decimal(18, 2)

  stockMinimum        Int     @default(0)
  stockMaximum        Int     @default(0)
  targetRestockPeriod Int     @default(7)
  allowedToSell       Boolean @default(true)
  displayInCatalog    Boolean @default(false)

  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?

  apotek       Apotek        @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  rackLocation RackLocation? @relation(fields: [rackLocationId], references: [id], onDelete: SetNull)
  tax          Tax?          @relation(fields: [taxId], references: [id], onDelete: SetNull)

  categories                   ProductCategory[]
  packagingUnits               PackagingUnit[]
  priceSellTiers               PriceSellTier[]
  priceBuyHistory              PriceBuyHistory[]
  stockLots                    StockLot[]
  stockMutations               StockMutation[]
  purchaseItems                PurchaseInvoiceItem[]
  saleItems                    SaleItem[]
  concoctionIngredients        ConcoctionIngredient[]
  prescriptionFileItems        PrescriptionFileItem[]
  prescriptionItems            PrescriptionItem[]
  prescriptionConcoctionParts  PrescriptionConcoctionComponent[]

  @@unique([apotekId, sku])
  @@index([apotekId, barcode])
  @@index([apotekId, name])
  @@index([apotekId, updatedAt])
}

model ProductCategory {
  productId  String
  categoryId String

  product  Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  category Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@id([productId, categoryId])
}

model PackagingUnit {
  id                  String  @id @default(cuid())
  productId           String
  code                String  // Contoh: "key_strip", "key_box"
  label               String  // Contoh: "Strip", "Box"
  isDefault           Boolean @default(false) // true = satuan dasar (1/1)
  isBpomReportingUnit Boolean @default(false)
  // Rasio konversi eksak terhadap satuan dasar: baseQty = qty * (dividend / divisor)
  dividend            Decimal @default(1) @db.Decimal(18, 6)
  divisor             Decimal @default(1) @db.Decimal(18, 6)

  product               Product               @relation(fields: [productId], references: [id], onDelete: Cascade)
  priceSellTiers        PriceSellTier[]
  purchaseItems         PurchaseInvoiceItem[] @relation("PurchaseUnit")
  purchaseBaseItems     PurchaseInvoiceItem[] @relation("PurchaseBaseUnit")
  saleItems             SaleItem[]
  concoctionIngredients ConcoctionIngredient[]
  prescriptionFileItems PrescriptionFileItem[]
  prescriptionItems     PrescriptionItem[]
  concoctionComponents  PrescriptionConcoctionComponent[]

  @@unique([productId, code])
  @@index([productId, isDefault])
}

model PriceSellTier {
  id              String       @id @default(cuid())
  productId       String
  packagingUnitId String?
  channel         PriceChannel @default(OFFLINE)
  value           Decimal      @db.Decimal(18, 2)
  minQty          Int?         // null = harga default/dasar; >=1 = grosir/tiering
  membershipCode  String?      // null/"" = umum; kode tier member jika ada
  notes           String?
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt

  product       Product        @relation(fields: [productId], references: [id], onDelete: Cascade)
  packagingUnit PackagingUnit? @relation(fields: [packagingUnitId], references: [id], onDelete: SetNull)
  saleItems     SaleItem[]

  @@index([productId, channel, minQty])
}

model PriceBuyHistory {
  id            String   @id @default(cuid())
  productId     String
  supplierId    String
  value         Decimal  @db.Decimal(18, 2) // HPP per satuan dasar
  suppliedAt    DateTime
  serverAddedAt DateTime @default(now())

  product  Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  supplier Contact @relation(fields: [supplierId], references: [id], onDelete: Restrict)

  @@index([productId, suppliedAt(sort: Desc)])
}

// ============================================================================
// KONTAK TERPADU (SUPPLIER/PBF, PASIEN/PELANGGAN, DOKTER)
// ============================================================================

model Contact {
  id              String      @id @default(cuid())
  apotekId        String
  contactType     ContactType
  name            String
  phone           String?
  email           String?
  address         String?
  nik             String?
  contactApotekId String?
  notes           String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  deletedAt       DateTime?

  apotek           Apotek            @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  supplierProfile  SupplierProfile?
  customerProfile  CustomerProfile?
  physicianProfile PhysicianProfile?

  priceBuyHistories     PriceBuyHistory[]
  stockLots             StockLot[]
  purchaseInvoices      PurchaseInvoice[]
  saleInvoicesCustomer  SaleInvoice[]      @relation("SaleCustomer")
  saleInvoicesPhysician SaleInvoice[]      @relation("SalePhysician")
  rxFilesCustomer       PrescriptionFile[] @relation("RxFileCustomer")
  rxFilesPhysician      PrescriptionFile[] @relation("RxFilePhysician")
  rxCustomer            Prescription[]     @relation("RxCustomer")
  rxPhysician           Prescription[]     @relation("RxPhysician")

  @@index([apotekId, contactType, name])
  @@index([apotekId, updatedAt])
}

model SupplierProfile {
  contactId                        String    @id
  pbfCode                          String?
  npwp                             String?
  personInChargeName               String?
  sipaNumber                       String?
  sipaExpiredAt                    DateTime?
  goodPracticeCertificateNumber    String?   // Sertifikat CDOB
  goodPracticeCertificateExpiredAt DateTime?
  businessPermitNumber             String?
  businessPermitExpiredAt          DateTime?
  creditPaymentDueInDays           Int       @default(0) // Termin TOP (hari)
  minimalOrder                     Decimal   @default(0) @db.Decimal(18, 2)
  returnBeforeExpiredInMonths      Int       @default(0) // Batas retur sebelum ED (bulan)

  contact Contact @relation(fields: [contactId], references: [id], onDelete: Cascade)
}

model CustomerProfile {
  contactId            String    @id
  apotekId             String
  contactCode          String    // Auto: "CUS000001"
  medicalRecordCode    String    // Auto: "EMR000001"
  sex                  Sex?
  birthDate            DateTime? @db.Date
  birthPlace           String?
  occupation           String?
  institution          String?
  province             String?
  regency              String?
  district             String?
  village              String?
  memberId             String?
  membershipCode       String?
  totalReceivableLimit Decimal   @default(0) @db.Decimal(18, 2)

  contact Contact @relation(fields: [contactId], references: [id], onDelete: Cascade)
  apotek  Apotek  @relation(fields: [apotekId], references: [id], onDelete: Cascade)

  @@unique([apotekId, medicalRecordCode])
  @@unique([apotekId, contactCode])
  @@index([memberId])
}

model PhysicianProfile {
  contactId      String  @id
  sip            String  // Nomor SIP Dokter
  specialization String?

  contact Contact @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@index([sip])
}

// ============================================================================
// PEMBELIAN & PENERIMAAN FAKTUR
// ============================================================================

model PurchaseInvoice {
  id                   String        @id @default(cuid())
  apotekId             String
  supplierId           String
  warehouseId          String
  sessionId            String?
  invoiceCode          String        // Nomor faktur supplier (sysInvoiceCode)
  extInvoiceCode       String?
  poCode               String?
  purchaseOrderId      String?
  invoiceDate          DateTime
  suppliedAt           DateTime
  paymentMethod        PaymentMethod
  paymentDayTerm       Int           @default(0)
  paymentDueDate       DateTime
  taxType              TaxType       @default(TAX_INCLUDED)
  enablePkpCalculation Boolean       @default(false)

  discountType        DiscountType @default(PERCENT)
  discountPercentage  Decimal      @default(0) @db.Decimal(5, 2)
  discountValue       Decimal      @default(0) @db.Decimal(18, 2)
  additionalCostValue Decimal      @default(0) @db.Decimal(18, 2)
  cashbackValue       Decimal      @default(0) @db.Decimal(18, 2)
  productTotalValue   Decimal      @db.Decimal(18, 2)
  grandTotal          Decimal      @db.Decimal(18, 2)

  isPartiallyReceived Boolean   @default(false)
  notes               String?
  invoiceImagesSrc    String[]
  createdByUserId     String
  isVoided            Boolean   @default(false)
  voidedByUserId      String?
  voidedAt            DateTime?
  voidedNotes         String?
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  apotek    Apotek          @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  supplier  Contact         @relation(fields: [supplierId], references: [id], onDelete: Restrict)
  warehouse Warehouse       @relation(fields: [warehouseId], references: [id], onDelete: Restrict)
  session   CashierSession? @relation(fields: [sessionId], references: [id], onDelete: SetNull)

  items         PurchaseInvoiceItem[]
  taxes         PurchaseInvoiceTax[]
  mutations     StockMutation[]
  ledgerEntries LedgerEntry[]

  @@unique([apotekId, invoiceCode, supplierId])
  @@index([apotekId, invoiceDate])
  @@index([apotekId, paymentDueDate])
}

model PurchaseInvoiceTax {
  id                  String  @id @default(cuid())
  purchaseInvoiceId   String
  taxId               String
  label               String
  percentage          Decimal @db.Decimal(5, 2)
  accountPath         String?
  dppValueFromProduct Decimal @db.Decimal(18, 4)
  taxValueFromProduct Decimal @db.Decimal(18, 4)
  dppValue            Decimal @db.Decimal(18, 4)
  taxValue            Decimal @db.Decimal(18, 4)

  purchaseInvoice PurchaseInvoice @relation(fields: [purchaseInvoiceId], references: [id], onDelete: Cascade)
  tax             Tax             @relation(fields: [taxId], references: [id], onDelete: Restrict)
}

model PurchaseInvoiceItem {
  id                String       @id @default(cuid())
  purchaseInvoiceId String
  productId         String
  packagingUnitId   String
  basePackagingUnitId String
  qty               Decimal      @db.Decimal(18, 4) // Qty dalam satuan beli
  unitDividend      Decimal      @db.Decimal(18, 6) // Snapshot rasio saat beli
  unitDivisor       Decimal      @db.Decimal(18, 6)
  baseQty           Decimal      @db.Decimal(18, 4) // Qty hasil konversi ke satuan dasar
  baseValue         Decimal      @db.Decimal(18, 2) // HNA per kemasan beli
  cogsValue         Decimal      @db.Decimal(18, 4) // HPP per satuan dasar
  discountType      DiscountType @default(PERCENT)
  discountPercentage Decimal     @default(0) @db.Decimal(5, 2)
  discountValue     Decimal      @default(0) @db.Decimal(18, 2)
  taxId             String?
  taxPercentage     Decimal      @default(0) @db.Decimal(5, 2)
  unitTaxValue      Decimal      @default(0) @db.Decimal(18, 6) // Pajak per 1 unit beli
  lineTaxValue      Decimal      @default(0) @db.Decimal(18, 4) // Total pajak baris = unitTaxValue * qty
  subtotalValue     Decimal      @db.Decimal(18, 2)
  batchCode         String
  expireDate        DateTime     @db.Date

  purchaseInvoice   PurchaseInvoice @relation(fields: [purchaseInvoiceId], references: [id], onDelete: Cascade)
  product           Product         @relation(fields: [productId], references: [id], onDelete: Restrict)
  packagingUnit     PackagingUnit   @relation("PurchaseUnit", fields: [packagingUnitId], references: [id], onDelete: Restrict)
  basePackagingUnit PackagingUnit   @relation("PurchaseBaseUnit", fields: [basePackagingUnitId], references: [id], onDelete: Restrict)
  tax               Tax?            @relation(fields: [taxId], references: [id], onDelete: SetNull)
  stockLot          StockLot?
}

// ============================================================================
// MANAJEMEN BATCH (FEFO) & MUTASI STOK LEDGER
// ============================================================================

model StockLot {
  id                    String   @id @default(cuid())
  apotekId              String
  productId             String
  warehouseId           String
  supplierId            String?
  ownerId               String   @default("-")
  purchaseInvoiceItemId String?  @unique
  batchCode             String
  expireDate            DateTime @db.Date
  unitCost              Decimal  @db.Decimal(18, 4) // HPP satuan dasar
  qtyInitial            Decimal  @db.Decimal(18, 4)
  qtyRemaining          Decimal  @db.Decimal(18, 4) // Saldo tersisa (dalam satuan dasar)
  suppliedAt            DateTime
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  apotek              Apotek               @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  product             Product              @relation(fields: [productId], references: [id], onDelete: Restrict)
  warehouse           Warehouse            @relation(fields: [warehouseId], references: [id], onDelete: Restrict)
  supplier            Contact?             @relation(fields: [supplierId], references: [id], onDelete: SetNull)
  purchaseInvoiceItem PurchaseInvoiceItem? @relation(fields: [purchaseInvoiceItemId], references: [id], onDelete: SetNull)
  mutations           StockMutation[]

  // Indeks utama untuk query FEFO & cek stok cepat
  @@index([apotekId, productId, warehouseId, expireDate(sort: Asc), qtyRemaining])
  @@index([apotekId, expireDate])
  @@index([productId, batchCode])
}

model StockMutation {
  id                String            @id @default(cuid())
  apotekId          String
  productId         String
  warehouseId       String
  stockLotId        String
  mutationType      StockMutationType
  qtyDelta          Decimal           @db.Decimal(18, 4) // Positif = masuk, Negatif = keluar
  unitCost          Decimal           @db.Decimal(18, 4) // HPP satuan dasar batch terkait
  priceSell         Decimal?          @db.Decimal(18, 2) // Terisi saat penjualan
  priceDiscount     Decimal?          @db.Decimal(18, 2)
  purchaseInvoiceId String?
  saleInvoiceId     String?
  prescriptionId    String?
  notes             String?
  createdAt         DateTime          @default(now())

  apotek          Apotek           @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  product         Product          @relation(fields: [productId], references: [id], onDelete: Restrict)
  warehouse       Warehouse        @relation(fields: [warehouseId], references: [id], onDelete: Restrict)
  stockLot        StockLot         @relation(fields: [stockLotId], references: [id], onDelete: Restrict)
  purchaseInvoice PurchaseInvoice? @relation(fields: [purchaseInvoiceId], references: [id], onDelete: SetNull)
  saleInvoice     SaleInvoice?     @relation(fields: [saleInvoiceId], references: [id], onDelete: SetNull)
  prescription    Prescription?    @relation(fields: [prescriptionId], references: [id], onDelete: SetNull)

  @@index([apotekId, productId, createdAt])
  @@index([saleInvoiceId])
  @@index([purchaseInvoiceId])
}

// ============================================================================
// TEMPLATE RACIKAN, BERKAS RESEP (ITER) & PENEBUSAN RESEP
// ============================================================================

model ConcoctionTemplate {
  id                  String    @id @default(cuid())
  apotekId            String
  name                String
  notes               String?   // Signa / aturan pakai
  outputPackagingKey  String    // Contoh: "key_strip"
  outputPackagingName String    // Contoh: "Strip"
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt
  deletedAt           DateTime?

  apotek                 Apotek                   @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  ingredients            ConcoctionIngredient[]
  prescriptionConcoctions PrescriptionConcoction[]

  @@index([apotekId, name])
}

model ConcoctionIngredient {
  id              String  @id @default(cuid())
  concoctionId    String
  productId       String
  packagingUnitId String
  qty             Decimal @db.Decimal(18, 4) // Qty bahan per 1 unit racikan
  notes           String?

  concoction    ConcoctionTemplate @relation(fields: [concoctionId], references: [id], onDelete: Cascade)
  product       Product            @relation(fields: [productId], references: [id], onDelete: Restrict)
  packagingUnit PackagingUnit      @relation(fields: [packagingUnitId], references: [id], onDelete: Restrict)
}

model PrescriptionFile {
  id                       String                         @id @default(cuid())
  apotekId                 String
  prescriptionCode         String
  prescriptionDate         DateTime                       @db.Date
  rxCategory               String                         @default("IN")
  inputType                String                         @default("Teks Digital")
  iterRx                   Int                            @default(1) // Batas total iter
  originPrescriptionFileId String?
  handlingStatus           PrescriptionFileHandlingStatus @default(NOT_YET_REDEEMED)
  isPartiallyRedeemed      Boolean                        @default(false)
  customerId               String
  physicianId              String
  pharmacistName           String?
  pharmacistPhone          String?
  pharmacistEmail          String?
  pharmacistSipa           String?
  pharmacistStraNumber     String?
  notes                    String?
  createdByUserId          String
  createdAt                DateTime                       @default(now())
  updatedAt                DateTime                       @updatedAt

  apotek        Apotek                 @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  customer      Contact                @relation("RxFileCustomer", fields: [customerId], references: [id], onDelete: Restrict)
  physician     Contact                @relation("RxFilePhysician", fields: [physicianId], references: [id], onDelete: Restrict)
  items         PrescriptionFileItem[]
  prescriptions Prescription[]

  @@unique([apotekId, prescriptionCode])
  @@index([apotekId, handlingStatus, createdAt])
}

model PrescriptionFileItem {
  id                 String  @id @default(cuid())
  prescriptionFileId String
  productId          String
  packagingUnitId    String
  qty                Decimal @db.Decimal(18, 4)
  redeemedQty        Decimal @default(0) @db.Decimal(18, 4)
  iter               Int?
  text               String?
  notes              String?

  prescriptionFile PrescriptionFile @relation(fields: [prescriptionFileId], references: [id], onDelete: Cascade)
  product          Product          @relation(fields: [productId], references: [id], onDelete: Restrict)
  packagingUnit    PackagingUnit    @relation(fields: [packagingUnitId], references: [id], onDelete: Restrict)
}

model Prescription {
  id                  String                     @id @default(cuid())
  apotekId            String
  prescriptionFileId  String?
  prescriptionCode    String
  prescriptionDate    DateTime                   @db.Date
  name                String                     @default("Resep")
  handlingStatus      PrescriptionHandlingStatus @default(OPEN)
  isPartiallyRedeemed Boolean                    @default(false)
  customerId          String
  physicianId         String
  priceEmbalase       Decimal                    @default(0) @db.Decimal(18, 2)
  priceService        Decimal                    @default(0) @db.Decimal(18, 2)
  priceShipping       Decimal                    @default(0) @db.Decimal(18, 2)
  priceDiscount       Decimal                    @default(0) @db.Decimal(18, 2)
  grandTotal          Decimal                    @default(0) @db.Decimal(18, 2)
  notes               String?
  createdByUserId     String
  createdAt           DateTime                   @default(now())
  updatedAt           DateTime                   @updatedAt

  apotek           Apotek                   @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  prescriptionFile PrescriptionFile?        @relation(fields: [prescriptionFileId], references: [id], onDelete: SetNull)
  customer         Contact                  @relation("RxCustomer", fields: [customerId], references: [id], onDelete: Restrict)
  physician        Contact                  @relation("RxPhysician", fields: [physicianId], references: [id], onDelete: Restrict)
  items            PrescriptionItem[]
  concoctions      PrescriptionConcoction[]
  saleItems        SaleItem[]
  stockMutations   StockMutation[]

  @@unique([apotekId, prescriptionCode])
  @@index([apotekId, handlingStatus, updatedAt])
}

model PrescriptionItem {
  id                  String  @id @default(cuid())
  prescriptionId      String
  productId           String
  packagingUnitId     String
  qty                 Decimal @db.Decimal(18, 4)
  priceSell           Decimal @db.Decimal(18, 2)
  priceSellPerPackage Decimal @db.Decimal(18, 2)
  subtotal            Decimal @db.Decimal(18, 2)
  notes               String?

  prescription  Prescription  @relation(fields: [prescriptionId], references: [id], onDelete: Cascade)
  product       Product       @relation(fields: [productId], references: [id], onDelete: Restrict)
  packagingUnit PackagingUnit @relation(fields: [packagingUnitId], references: [id], onDelete: Restrict)
}

model PrescriptionConcoction {
  id                 String  @id @default(cuid())
  prescriptionId     String
  templateId         String?
  name               String
  notes              String? // Signa racikan
  qty                Decimal @db.Decimal(18, 4)
  packagingUnitLabel String
  grandTotal         Decimal @db.Decimal(18, 2)

  prescription Prescription                      @relation(fields: [prescriptionId], references: [id], onDelete: Cascade)
  template     ConcoctionTemplate?               @relation(fields: [templateId], references: [id], onDelete: SetNull)
  components   PrescriptionConcoctionComponent[]
  saleItems    SaleItem[]
}

model PrescriptionConcoctionComponent {
  id                       String  @id @default(cuid())
  prescriptionConcoctionId String
  productId                String
  packagingUnitId          String
  qty                      Decimal @db.Decimal(18, 4) // Total bahan terpakai
  priceSell                Decimal @db.Decimal(18, 2)
  priceSellPerPackage      Decimal @db.Decimal(18, 2)
  subtotal                 Decimal @db.Decimal(18, 2)
  notes                    String?

  prescriptionConcoction PrescriptionConcoction @relation(fields: [prescriptionConcoctionId], references: [id], onDelete: Cascade)
  product                Product                @relation(fields: [productId], references: [id], onDelete: Restrict)
  packagingUnit          PackagingUnit          @relation(fields: [packagingUnitId], references: [id], onDelete: Restrict)
}

// ============================================================================
// KASIR / POS & PEMBAYARAN SPLIT PAYMENT
// ============================================================================

model SaleInvoice {
  id                     String   @id @default(cuid())
  apotekId               String
  warehouseId            String
  sessionId              String
  sysInvoiceCode         String   // Contoh: "SIN-261127-001"
  accessCode             String   // PIN 4 digit struk: "5462"
  extInvoiceCode         String?
  customerId             String?
  physicianId            String?
  priceDiscount          Decimal  @default(0) @db.Decimal(18, 2)
  priceDiscountPoint     Decimal  @default(0) @db.Decimal(18, 2)
  additionalCost         Decimal  @default(0) @db.Decimal(18, 2)
  roundingCost           Decimal  @default(0) @db.Decimal(18, 2)
  priceShipping          Decimal  @default(0) @db.Decimal(18, 2)
  priceEmbalase          Decimal  @default(0) @db.Decimal(18, 2)
  priceService           Decimal  @default(0) @db.Decimal(18, 2)
  grandTotal             Decimal  @db.Decimal(18, 2)
  totalPayment           Decimal  @db.Decimal(18, 2)
  changeAmount           Decimal  @default(0) @db.Decimal(18, 2)
  enablePkpCalculation   Boolean  @default(false)
  ignoreMinimumEdWarning Boolean  @default(false)
  notes                  String?
  createdByUserId        String
  userCreatedAt          DateTime
  isVoided               Boolean  @default(false)
  voidedAt               DateTime?
  voidedNotes            String?
  createdAt              DateTime @default(now())
  updatedAt              DateTime @updatedAt

  apotek    Apotek         @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  warehouse Warehouse      @relation(fields: [warehouseId], references: [id], onDelete: Restrict)
  session   CashierSession @relation(fields: [sessionId], references: [id], onDelete: Restrict)
  customer  Contact?       @relation("SaleCustomer", fields: [customerId], references: [id], onDelete: SetNull)
  physician Contact?       @relation("SalePhysician", fields: [physicianId], references: [id], onDelete: SetNull)

  items         SaleItem[]
  payments      SalePayment[]
  mutations     StockMutation[]
  ledgerEntries LedgerEntry[]

  @@unique([apotekId, sysInvoiceCode])
  @@index([apotekId, userCreatedAt])
  @@index([apotekId, sessionId])
}

model SaleItem {
  id                       String   @id @default(cuid())
  saleInvoiceId            String
  productId                String
  packagingUnitId          String
  priceSellTierId          String?
  prescriptionId           String?
  prescriptionConcoctionId String?
  qty                      Decimal  @db.Decimal(18, 4) // Qty satuan jual
  baseQty                  Decimal  @db.Decimal(18, 4) // Qty satuan dasar = qty * (dividend / divisor)
  priceSell                Decimal  @db.Decimal(18, 2) // Harga jual satuan dasar
  priceSellPerPackage      Decimal  @db.Decimal(18, 2) // Harga jual satuan jual
  priceDiscount            Decimal  @default(0) @db.Decimal(18, 2)
  priceDiscountPerPackage  Decimal  @default(0) @db.Decimal(18, 2)
  subtotalDiscount         Decimal  @default(0) @db.Decimal(18, 2)
  subtotal                 Decimal  @db.Decimal(18, 2)
  cogsTotal                Decimal  @db.Decimal(18, 4) // Akumulasi HPP aktual dari StockMutation FEFO
  taxId                    String?
  taxPercentage            Decimal? @db.Decimal(5, 2)
  taxValue                 Decimal? @db.Decimal(18, 4)
  notes                    String?

  saleInvoice            SaleInvoice             @relation(fields: [saleInvoiceId], references: [id], onDelete: Cascade)
  product                Product                 @relation(fields: [productId], references: [id], onDelete: Restrict)
  packagingUnit          PackagingUnit           @relation(fields: [packagingUnitId], references: [id], onDelete: Restrict)
  priceSellTier          PriceSellTier?          @relation(fields: [priceSellTierId], references: [id], onDelete: SetNull)
  prescription           Prescription?           @relation(fields: [prescriptionId], references: [id], onDelete: SetNull)
  prescriptionConcoction PrescriptionConcoction? @relation(fields: [prescriptionConcoctionId], references: [id], onDelete: SetNull)
  tax                    Tax?                    @relation(fields: [taxId], references: [id], onDelete: SetNull)

  @@index([saleInvoiceId])
  @@index([prescriptionId])
}

model SalePayment {
  id             String           @id @default(cuid())
  saleInvoiceId  String
  channelId      PaymentChannelId
  label          String           // Contoh: "Uang Tunai", "Kredit"
  amount         Decimal          @db.Decimal(18, 2)
  paymentDueDate DateTime?
  qrisRef        String?

  saleInvoice SaleInvoice @relation(fields: [saleInvoiceId], references: [id], onDelete: Cascade)

  @@index([saleInvoiceId])
}

// ============================================================================
// JURNAL AKUNTANSI / LEDGER
// ============================================================================

model LedgerEntry {
  id                String              @id @default(cuid())
  apotekId          String
  referenceType     LedgerReferenceType
  purchaseInvoiceId String?
  saleInvoiceId     String?
  accountPath       String              // Contoh: "asset/inventory/warehouse/<id>"
  debit             Decimal             @default(0) @db.Decimal(18, 2)
  credit            Decimal             @default(0) @db.Decimal(18, 2)
  ownerId           String              @default("-")
  notes             String?
  userCreatedAt     DateTime
  createdAt         DateTime            @default(now())

  apotek          Apotek           @relation(fields: [apotekId], references: [id], onDelete: Cascade)
  purchaseInvoice PurchaseInvoice? @relation(fields: [purchaseInvoiceId], references: [id], onDelete: Cascade)
  saleInvoice     SaleInvoice?     @relation(fields: [saleInvoiceId], references: [id], onDelete: Cascade)

  @@index([apotekId, accountPath, userCreatedAt])
}
```

---

## 3. Aturan Bisnis Kritis & *Edge Cases* Backend (Next.js API / Service Layer)

Seluruh transaksi wajib dieksekusi di dalam `prisma.$transaction(async (tx) => { ... })` dengan isolasi konkurensi (*row-level locking*) untuk mencegah *race condition* stok.

### 3.1 Transaksi Pembelian & Penerimaan Faktur (`POST /api/purchasing`)
1. **Validasi Duplikasi Faktur & Termin Kredit:**
   - Cek keunikan `(apotekId, supplierId, invoiceCode)` sebelum simpan (menggantikan *pre-check* `purchasing/search`).
   - Jika `paymentMethod === "KREDIT"`, otomatis hitung `paymentDueDate = invoiceDate + supplier.creditPaymentDueInDays` (kecuali di-override eksplisit), dan tolak jika `paymentDayTerm < 0`.
2. **Konversi Satuan & Kalkulasi HPP (`cogsValue`):**
   - Ambil `PackagingUnit` pembelian dari database (jangan percaya angka rasio dari klien); hitung:
     $$\text{baseQty} = \text{qty} \times \frac{\text{dividend}}{\text{divisor}}, \quad \text{cogsValue} = \frac{\text{netUnitBuyPrice}}{\text{dividend} / \text{divisor}}$$
   - **Perbaikan Anomali Pajak Sumber:** Pada sistem lama (`03-pembelian-stok.md`), `products[].taxValue` menyimpan pajak *per 1 unit*, bukan total baris. Backend baru harus menyimpan keduanya secara eksplisit: `unitTaxValue` dan `lineTaxValue = unitTaxValue * qty`. Untuk `TAX_INCLUDED`:
     $$\text{dpp} = \frac{\text{subtotal}}{1 + \text{taxPercentage}/100}, \quad \text{lineTaxValue} = \text{subtotal} - \text{dpp}$$
3. **Penciptaan Lot Stok, Riwayat Harga Beli & Jurnal:**
   - Setiap baris item faktur menciptakan `1` record `StockLot` baru (`qtyInitial = qtyRemaining = baseQty`, `unitCost = cogsValue`) dan `1` record `StockMutation` (`PURCHASE_IN`, `qtyDelta = +baseQty`).
   - Catat `PriceBuyHistory` dengan `value = cogsValue` serta perbarui `Product.priceBuyRef` bila kebijakan apotek memakai harga beli terakhir.
   - Posting jurnal `LedgerEntry` seimbang (Debit: Persediaan Gudang + PPN Masukan jika PKP/TaxExcluded; Kredit: Hutang Supplier / Kas Tunai).

### 3.2 Transaksi Penjualan Kasir & Alokasi FEFO (`POST /api/selling`)
1. **Validasi Harga Jual & Tier Grosir di Sisi Server:**
   - Backend tidak boleh mempercayai mutlak `priceSell` / `subtotal` dari klien. Hitung ulang harga berdasarkan `PackagingUnit` yang dipilih (`priceSellPerPackage = priceSell * (dividend / divisor)`) dan verifikasi kecocokan `minQty` pada `PriceSellTier` (mis. `qty >= 10` berhak mendapat tier grosir Rp 1.500; jika `qty < 10`, wajib jatuh ke tier dasar Rp 2.500).
   - Validasi produk `allowedToSell === true` dan sesi kasir `session.isClosed === false` (kecuali ada izin khusus `ignoreClosedSessionId`).
2. **Algoritma Alokasi Batch FEFO dengan *Row-Level Lock* (`SELECT ... FOR UPDATE`):**
   - Karena klien POS tidak mengirim `batchCode` / `expireDate` (`04-penjualan-pos.md`), server wajib memilih lot secara otomatis dengan `tx.$queryRaw` mengunci baris `StockLot`:
     ```sql
     SELECT id, "qtyRemaining", "unitCost", "expireDate"
     FROM "StockLot"
     WHERE "apotekId" = $1 AND "productId" = $2 AND "warehouseId" = $3 AND "qtyRemaining" > 0
     ORDER BY "expireDate" ASC, "suppliedAt" ASC
     FOR UPDATE;
     ```
   - **Edge Case Multi-Batch (Split Lot):** Jika permintaan `baseQty = 15`, sementara batch terdekat ED hanya bersisa `10`, potong `10` dari batch pertama dan `5` dari batch kedua. Buat **2 record `StockMutation`** (`SALE_OUT`, `-10` dan `-5`) dan akumulasikan `cogsTotal = (10 * cost1) + (5 * cost2)` ke `SaleItem.cogsTotal`.
   - **Edge Case Stok Kurang / Kedaluwarsa:** Jika total `qtyRemaining < baseQty` (dan `allowSellNotAvailableStock = false`), batalkan seluruh transaksi (`409 Conflict`). Jika batch yang terambil memiliki `expireDate <= today` dan `ignoreMinimumEdWarning === false`, kembalikan error validasi agar kasir mengonfirmasi terlebih dahulu.
3. **Validasi Split Payment & Kembalian:**
   - Abaikan slot `payments[]` bernilai `0` (seperti slot `CREDIT: 0` yang ikut dikirim frontend pada `04-penjualan-pos.md`).
   - Pastikan `totalPayment = SUM(payments.amount)` dan `totalPayment >= grandTotal` (kecuali porsi kredit ke pelanggan terverifikasi dalam batas `CustomerProfile.totalReceivableLimit`).
   - Hitung `changeAmount = totalPayment - grandTotal` hanya dari pembayaran tunai berlebih, jangan biarkan `changeAmount < 0`.
   - Generate `sysInvoiceCode` (`SIN-YYMMDD-NNN`) menggunakan *atomic sequence* per apotek per hari agar aman terhadap transaksi kasir paralel.

### 3.3 Pelayanan & Penebusan Resep Racikan (`POST /api/prescriptions` & Checkout Resep)
1. **Pemisahan Pembuatan Template/Resep vs Pemotongan Stok:**
   - `ConcoctionTemplate`, `PrescriptionFile`, dan `Prescription` (`OPEN`) **tidak boleh mengurangi stok**. Pemotongan stok hanya terjadi sekali saat checkout di `POST /api/selling` (`05-pelayanan-resep.md`, `06-checkout-resep-opname.md`).
2. **Idempoten Status Resep & Penguncian Anti-Double-Redeem:**
   - Saat checkout menyertakan `prescriptionIds`, kunci baris `Prescription` dengan `FOR UPDATE` dan pastikan `handlingStatus === 'OPEN'` sebelum memproses pembayaran. Setelah sukses, ubah `handlingStatus` menjadi `'CLOSED'` secara atomik dalam transaksi yang sama untuk mencegah satu resep ditebus dua kali oleh dua tab kasir.
3. **Ekspansi Bahan Racikan & Kalkulasi Biaya Embalase/Jasa:**
   - Untuk setiap item di `PrescriptionConcoction`, kalikan kebutuhan bahan `consumedQty = concoction.qty * component.qty`, konversi ke satuan dasar melalui `PackagingUnit`, lalu jalankan alokasi **FEFO** yang sama seperti penjualan reguler untuk masing-masing komponen (`StockMutation.mutationType = 'PRESCRIPTION_OUT'`, `prescriptionId` terisi).
   - **Penjumlahan Biaya Dua Level (Sesuai Temuan `06-checkout-resep-opname.md`):**
     $$\text{SaleInvoice.grandTotal} = \sum \text{SaleItem.subtotal} + \sum \text{Prescription.grandTotal} + \text{SaleInvoice.priceEmbalase} + \text{SaleInvoice.priceService} + \text{priceShipping} + \text{additionalCost} - \text{priceDiscount}$$
   - Pastikan `priceEmbalase` dan `priceService` tidak terhitung ganda (*double-count*) antara level `Prescription` dan header `SaleInvoice`: jika biaya embalase/tuslah sudah disimpan di `Prescription`, jangan tambahkan ulang otomatis ke header `SaleInvoice` kecuali memang input tambahan di kasir.
4. **Pelacakan Iter Resep (`PrescriptionFile`):**
   - Bila `Prescription` tertaut ke `PrescriptionFile`, setiap penebusan item wajib memperbarui `PrescriptionFileItem.redeemedQty += redeemed`, mengecek `redeemedQty <= qty * COALESCE(item.iter, file.iterRx)`, lalu memperbarui `PrescriptionFile.handlingStatus` menjadi `PARTIALLY_REDEEMED` atau `FULLY_REDEEMED`.
5. **Validasi Wajib Narkotika & Psikotropika (Pelaporan SIPNAP):**
   - Apabila `SaleInvoice` atau `Prescription` memuat produk (termasuk bahan di dalam `PrescriptionConcoctionComponent`) dengan `drugClassification` bernilai `NARKOTIKA` atau `PSIKOTROPIKA`:
     - Wajib memiliki `customerId` dan `physicianId` yang terisi, serta `customer.name`, `customer.address`, `physician.name`, `physician.address`, dan `physicianProfile.sip` tidak boleh kosong (`400 Bad Request`).
     - Ini menjamin laporan keluar-masuk SIPNAP untuk audit BPOM/Dinkes selalu memiliki jejak pasien dan dokter penulis resep yang valid.
6. **Pembatalan / Void Transaksi (`POST /api/selling/:id/void`):**
   - Dilarang menghapus fisik (`DELETE`) `SaleInvoice` atau `StockMutation`. Void wajib membuat `StockMutation` pembalik (`+qty` kembali ke `StockLot` asalnya atau lot retur), membalik `LedgerEntry`, serta mengembalikan `Prescription.handlingStatus` ke `OPEN` apabila resep terkait belum diselesaikan ulang.

---

## 4. Strategi Pentahapan MVP (Hari Pertama Operasional Apotek)

Agar sistem cepat siap dipakai operasional 1 outlet tanpa memangkas integritas skema jangka panjang:

| Status di MVP | Tabel / Modul | Catatan Implementasi |
| :--- | :--- | :--- |
| **Aktif Penuh (UI + API)** | `Product`, `PackagingUnit`, `PriceSellTier`, `Contact` (Supplier/Customer/Physician), `PurchaseInvoice`, `StockLot`, `StockMutation`, `SaleInvoice`, `SalePayment`, `ConcoctionTemplate`, `Prescription` | Seluruh alur pembelian, FEFO kasir, racikan, resep, dan laporan omzet/HPP/laba kotor + laporan SIPNAP aktif sejak hari pertama. |
| **Aktif di DB, UI Ditunda** | `LedgerEntry`, `PrescriptionFile` | Tetap dimigrasi di PostgreSQL agar tidak ada *breaking migration* nanti. Untuk MVP 1 outlet: input & tebus resep disatukan di alur `Prescription` (tanpa input ganda ke `PrescriptionFile`), dan pelaporan laba rugi diambil langsung dari agregasi `SaleInvoice` & `SaleItem.cogsTotal`. |
