-- AlterTable
ALTER TABLE "CashierSession" ADD COLUMN     "cashVariance" DECIMAL(18,2),
ADD COLUMN     "closedById" TEXT,
ADD COLUMN     "closingCashActual" DECIMAL(18,2),
ADD COLUMN     "closingCashExpected" DECIMAL(18,2),
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "openingCash" DECIMAL(18,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ApotekProfile" (
    "apotekId" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "province" TEXT,
    "regency" TEXT,
    "district" TEXT,
    "village" TEXT,
    "postalCode" TEXT,
    "operatingHours" TEXT,
    "npwp" TEXT,
    "nib" TEXT,
    "siaNumber" TEXT,
    "siaExpiredAt" DATE,
    "ownerName" TEXT,
    "ownerPhone" TEXT,
    "apjName" TEXT,
    "apjPhone" TEXT,
    "apjStraNumber" TEXT,
    "apjSipaNumber" TEXT,
    "apjSipaExpiredAt" DATE,
    "apingName" TEXT,
    "apingSipaNumber" TEXT,
    "bankName" TEXT,
    "bankBranch" TEXT,
    "bankAccountName" TEXT,
    "bankAccountNumber" TEXT,
    "enablePkp" BOOLEAN NOT NULL DEFAULT false,
    "hideVoidedByDefault" BOOLEAN NOT NULL DEFAULT false,
    "closingBookDate" DATE,
    "saleCodePrefix" TEXT NOT NULL DEFAULT 'SIN',
    "purchaseCodePrefix" TEXT NOT NULL DEFAULT 'PIN',
    "receiptHeader" TEXT,
    "receiptFooter" TEXT,
    "receiptPaperSize" TEXT NOT NULL DEFAULT '80mm',
    "etiquetteFooter" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApotekProfile_pkey" PRIMARY KEY ("apotekId")
);

-- CreateTable
CREATE TABLE "UnitCatalog" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnitCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerCategory" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "defaultDiscountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UnitCatalog_apotekId_idx" ON "UnitCatalog"("apotekId");

-- CreateIndex
CREATE UNIQUE INDEX "UnitCatalog_apotekId_code_key" ON "UnitCatalog"("apotekId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "UnitCatalog_apotekId_label_key" ON "UnitCatalog"("apotekId", "label");

-- CreateIndex
CREATE INDEX "CustomerCategory_apotekId_idx" ON "CustomerCategory"("apotekId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCategory_apotekId_code_key" ON "CustomerCategory"("apotekId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCategory_apotekId_name_key" ON "CustomerCategory"("apotekId", "name");

-- AddForeignKey
ALTER TABLE "ApotekProfile" ADD CONSTRAINT "ApotekProfile_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitCatalog" ADD CONSTRAINT "UnitCatalog_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCategory" ADD CONSTRAINT "CustomerCategory_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;
