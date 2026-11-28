-- CreateEnum
CREATE TYPE "DrugClassification" AS ENUM ('BIASA', 'BEBAS_TERBATAS', 'KERAS', 'PSIKOTROPIKA', 'NARKOTIKA', 'ALKES', 'LAINNYA');

-- CreateEnum
CREATE TYPE "PriceSellType" AS ENUM ('AUTOMATIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "PriceChannel" AS ENUM ('OFFLINE', 'ONLINE');

-- CreateEnum
CREATE TYPE "SalesCommissionType" AS ENUM ('NONE', 'PERCENTAGE', 'FIXED');

-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('SUPPLIER', 'CUSTOMER', 'PHYSICIAN');

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('L', 'P');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('TUNAI', 'KREDIT', 'QRIS', 'TRANSFER', 'DEBIT');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "TaxType" AS ENUM ('TAX_INCLUDED', 'TAX_EXCLUDED', 'NO_TAX');

-- CreateEnum
CREATE TYPE "StockMutationType" AS ENUM ('PURCHASE_IN', 'SALE_OUT', 'PRESCRIPTION_OUT', 'SALE_RETURN_IN', 'PURCHASE_RETURN_OUT', 'OPNAME_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "PrescriptionFileHandlingStatus" AS ENUM ('NOT_YET_REDEEMED', 'PARTIALLY_REDEEMED', 'FULLY_REDEEMED');

-- CreateEnum
CREATE TYPE "PrescriptionHandlingStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentChannelId" AS ENUM ('PETTYCASH', 'CREDIT', 'QRIS', 'BANK_TRANSFER', 'EDC');

-- CreateEnum
CREATE TYPE "LedgerReferenceType" AS ENUM ('PURCHASE_INVOICE', 'SALE_INVOICE', 'STOCK_ADJUSTMENT');

-- CreateTable
CREATE TABLE "Apotek" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT '+07:00',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Apotek_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Warehouse" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Warehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RackLocation" (
    "id" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RackLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tax" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "percentage" DECIMAL(5,2) NOT NULL,
    "accountPathForSales" TEXT,
    "accountPathForPurchase" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Tax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashierSession" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "openedById" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "isClosed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CashierSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "productType" TEXT NOT NULL DEFAULT 'Obat',
    "sku" TEXT,
    "barcode" TEXT,
    "nie" TEXT,
    "manufacturer" TEXT,
    "sediaan" TEXT,
    "zatAktif" TEXT,
    "drugClassification" "DrugClassification" NOT NULL DEFAULT 'BIASA',
    "isPrescriptionRequired" BOOLEAN NOT NULL DEFAULT false,
    "indication" TEXT,
    "notes" TEXT,
    "rackLocationId" TEXT,
    "taxId" TEXT,
    "priceBuyRef" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceHet" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceSellType" "PriceSellType" NOT NULL DEFAULT 'AUTOMATIC',
    "lastPriceSellUpdatedAt" TIMESTAMP(3),
    "salesCommissionType" "SalesCommissionType" NOT NULL DEFAULT 'NONE',
    "salesCommissionValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "stockMinimum" INTEGER NOT NULL DEFAULT 0,
    "stockMaximum" INTEGER NOT NULL DEFAULT 0,
    "targetRestockPeriod" INTEGER NOT NULL DEFAULT 7,
    "allowedToSell" BOOLEAN NOT NULL DEFAULT true,
    "displayInCatalog" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductCategory" (
    "productId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("productId","categoryId")
);

-- CreateTable
CREATE TABLE "PackagingUnit" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isBpomReportingUnit" BOOLEAN NOT NULL DEFAULT false,
    "dividend" DECIMAL(18,6) NOT NULL DEFAULT 1,
    "divisor" DECIMAL(18,6) NOT NULL DEFAULT 1,

    CONSTRAINT "PackagingUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceSellTier" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT,
    "channel" "PriceChannel" NOT NULL DEFAULT 'OFFLINE',
    "value" DECIMAL(18,2) NOT NULL,
    "minQty" INTEGER,
    "membershipCode" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PriceSellTier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceBuyHistory" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "value" DECIMAL(18,2) NOT NULL,
    "suppliedAt" TIMESTAMP(3) NOT NULL,
    "serverAddedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceBuyHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "contactType" "ContactType" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "nik" TEXT,
    "contactApotekId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierProfile" (
    "contactId" TEXT NOT NULL,
    "pbfCode" TEXT,
    "npwp" TEXT,
    "personInChargeName" TEXT,
    "sipaNumber" TEXT,
    "sipaExpiredAt" TIMESTAMP(3),
    "goodPracticeCertificateNumber" TEXT,
    "goodPracticeCertificateExpiredAt" TIMESTAMP(3),
    "businessPermitNumber" TEXT,
    "businessPermitExpiredAt" TIMESTAMP(3),
    "creditPaymentDueInDays" INTEGER NOT NULL DEFAULT 0,
    "minimalOrder" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "returnBeforeExpiredInMonths" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SupplierProfile_pkey" PRIMARY KEY ("contactId")
);

-- CreateTable
CREATE TABLE "CustomerProfile" (
    "contactId" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "contactCode" TEXT NOT NULL,
    "medicalRecordCode" TEXT NOT NULL,
    "sex" "Sex",
    "birthDate" DATE,
    "birthPlace" TEXT,
    "occupation" TEXT,
    "institution" TEXT,
    "province" TEXT,
    "regency" TEXT,
    "district" TEXT,
    "village" TEXT,
    "memberId" TEXT,
    "membershipCode" TEXT,
    "totalReceivableLimit" DECIMAL(18,2) NOT NULL DEFAULT 0,

    CONSTRAINT "CustomerProfile_pkey" PRIMARY KEY ("contactId")
);

-- CreateTable
CREATE TABLE "PhysicianProfile" (
    "contactId" TEXT NOT NULL,
    "sip" TEXT NOT NULL,
    "specialization" TEXT,

    CONSTRAINT "PhysicianProfile_pkey" PRIMARY KEY ("contactId")
);

-- CreateTable
CREATE TABLE "PurchaseInvoice" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "sessionId" TEXT,
    "invoiceCode" TEXT NOT NULL,
    "extInvoiceCode" TEXT,
    "poCode" TEXT,
    "purchaseOrderId" TEXT,
    "invoiceDate" TIMESTAMP(3) NOT NULL,
    "suppliedAt" TIMESTAMP(3) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "paymentDayTerm" INTEGER NOT NULL DEFAULT 0,
    "paymentDueDate" TIMESTAMP(3) NOT NULL,
    "taxType" "TaxType" NOT NULL DEFAULT 'TAX_INCLUDED',
    "enablePkpCalculation" BOOLEAN NOT NULL DEFAULT false,
    "discountType" "DiscountType" NOT NULL DEFAULT 'PERCENT',
    "discountPercentage" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discountValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "additionalCostValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "cashbackValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "productTotalValue" DECIMAL(18,2) NOT NULL,
    "grandTotal" DECIMAL(18,2) NOT NULL,
    "isPartiallyReceived" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "invoiceImagesSrc" TEXT[],
    "createdByUserId" TEXT NOT NULL,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidedByUserId" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidedNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseInvoiceTax" (
    "id" TEXT NOT NULL,
    "purchaseInvoiceId" TEXT NOT NULL,
    "taxId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "percentage" DECIMAL(5,2) NOT NULL,
    "accountPath" TEXT,
    "dppValueFromProduct" DECIMAL(18,4) NOT NULL,
    "taxValueFromProduct" DECIMAL(18,4) NOT NULL,
    "dppValue" DECIMAL(18,4) NOT NULL,
    "taxValue" DECIMAL(18,4) NOT NULL,

    CONSTRAINT "PurchaseInvoiceTax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseInvoiceItem" (
    "id" TEXT NOT NULL,
    "purchaseInvoiceId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT NOT NULL,
    "basePackagingUnitId" TEXT NOT NULL,
    "qty" DECIMAL(18,4) NOT NULL,
    "unitDividend" DECIMAL(18,6) NOT NULL,
    "unitDivisor" DECIMAL(18,6) NOT NULL,
    "baseQty" DECIMAL(18,4) NOT NULL,
    "baseValue" DECIMAL(18,2) NOT NULL,
    "cogsValue" DECIMAL(18,4) NOT NULL,
    "discountType" "DiscountType" NOT NULL DEFAULT 'PERCENT',
    "discountPercentage" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discountValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "taxId" TEXT,
    "taxPercentage" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "unitTaxValue" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "lineTaxValue" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "subtotalValue" DECIMAL(18,2) NOT NULL,
    "batchCode" TEXT NOT NULL,
    "expireDate" DATE NOT NULL,

    CONSTRAINT "PurchaseInvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLot" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "supplierId" TEXT,
    "ownerId" TEXT NOT NULL DEFAULT '-',
    "purchaseInvoiceItemId" TEXT,
    "batchCode" TEXT NOT NULL,
    "expireDate" DATE NOT NULL,
    "unitCost" DECIMAL(18,4) NOT NULL,
    "qtyInitial" DECIMAL(18,4) NOT NULL,
    "qtyRemaining" DECIMAL(18,4) NOT NULL,
    "suppliedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMutation" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "stockLotId" TEXT NOT NULL,
    "mutationType" "StockMutationType" NOT NULL,
    "qtyDelta" DECIMAL(18,4) NOT NULL,
    "unitCost" DECIMAL(18,4) NOT NULL,
    "priceSell" DECIMAL(18,2),
    "priceDiscount" DECIMAL(18,2),
    "purchaseInvoiceId" TEXT,
    "saleInvoiceId" TEXT,
    "prescriptionId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMutation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConcoctionTemplate" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "outputPackagingKey" TEXT NOT NULL,
    "outputPackagingName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ConcoctionTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConcoctionIngredient" (
    "id" TEXT NOT NULL,
    "concoctionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT NOT NULL,
    "qty" DECIMAL(18,4) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "ConcoctionIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrescriptionFile" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "prescriptionCode" TEXT NOT NULL,
    "prescriptionDate" DATE NOT NULL,
    "rxCategory" TEXT NOT NULL DEFAULT 'IN',
    "inputType" TEXT NOT NULL DEFAULT 'Teks Digital',
    "iterRx" INTEGER NOT NULL DEFAULT 1,
    "originPrescriptionFileId" TEXT,
    "handlingStatus" "PrescriptionFileHandlingStatus" NOT NULL DEFAULT 'NOT_YET_REDEEMED',
    "isPartiallyRedeemed" BOOLEAN NOT NULL DEFAULT false,
    "customerId" TEXT NOT NULL,
    "physicianId" TEXT NOT NULL,
    "pharmacistName" TEXT,
    "pharmacistPhone" TEXT,
    "pharmacistEmail" TEXT,
    "pharmacistSipa" TEXT,
    "pharmacistStraNumber" TEXT,
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrescriptionFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrescriptionFileItem" (
    "id" TEXT NOT NULL,
    "prescriptionFileId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT NOT NULL,
    "qty" DECIMAL(18,4) NOT NULL,
    "redeemedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "iter" INTEGER,
    "text" TEXT,
    "notes" TEXT,

    CONSTRAINT "PrescriptionFileItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prescription" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "prescriptionFileId" TEXT,
    "prescriptionCode" TEXT NOT NULL,
    "prescriptionDate" DATE NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Resep',
    "handlingStatus" "PrescriptionHandlingStatus" NOT NULL DEFAULT 'OPEN',
    "isPartiallyRedeemed" BOOLEAN NOT NULL DEFAULT false,
    "customerId" TEXT NOT NULL,
    "physicianId" TEXT NOT NULL,
    "priceEmbalase" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceService" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceShipping" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceDiscount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Prescription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrescriptionItem" (
    "id" TEXT NOT NULL,
    "prescriptionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT NOT NULL,
    "qty" DECIMAL(18,4) NOT NULL,
    "priceSell" DECIMAL(18,2) NOT NULL,
    "priceSellPerPackage" DECIMAL(18,2) NOT NULL,
    "subtotal" DECIMAL(18,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "PrescriptionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrescriptionConcoction" (
    "id" TEXT NOT NULL,
    "prescriptionId" TEXT NOT NULL,
    "templateId" TEXT,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "qty" DECIMAL(18,4) NOT NULL,
    "packagingUnitLabel" TEXT NOT NULL,
    "grandTotal" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "PrescriptionConcoction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrescriptionConcoctionComponent" (
    "id" TEXT NOT NULL,
    "prescriptionConcoctionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT NOT NULL,
    "qty" DECIMAL(18,4) NOT NULL,
    "priceSell" DECIMAL(18,2) NOT NULL,
    "priceSellPerPackage" DECIMAL(18,2) NOT NULL,
    "subtotal" DECIMAL(18,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "PrescriptionConcoctionComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleInvoice" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "sysInvoiceCode" TEXT NOT NULL,
    "accessCode" TEXT NOT NULL,
    "extInvoiceCode" TEXT,
    "customerId" TEXT,
    "physicianId" TEXT,
    "priceDiscount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceDiscountPoint" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "additionalCost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "roundingCost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceShipping" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceEmbalase" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceService" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(18,2) NOT NULL,
    "totalPayment" DECIMAL(18,2) NOT NULL,
    "changeAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "enablePkpCalculation" BOOLEAN NOT NULL DEFAULT false,
    "ignoreMinimumEdWarning" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "userCreatedAt" TIMESTAMP(3) NOT NULL,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidedAt" TIMESTAMP(3),
    "voidedNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SaleInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleItem" (
    "id" TEXT NOT NULL,
    "saleInvoiceId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "packagingUnitId" TEXT NOT NULL,
    "priceSellTierId" TEXT,
    "prescriptionId" TEXT,
    "prescriptionConcoctionId" TEXT,
    "qty" DECIMAL(18,4) NOT NULL,
    "baseQty" DECIMAL(18,4) NOT NULL,
    "priceSell" DECIMAL(18,2) NOT NULL,
    "priceSellPerPackage" DECIMAL(18,2) NOT NULL,
    "priceDiscount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "priceDiscountPerPackage" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "subtotalDiscount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(18,2) NOT NULL,
    "cogsTotal" DECIMAL(18,4) NOT NULL,
    "taxId" TEXT,
    "taxPercentage" DECIMAL(5,2),
    "taxValue" DECIMAL(18,4),
    "notes" TEXT,

    CONSTRAINT "SaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalePayment" (
    "id" TEXT NOT NULL,
    "saleInvoiceId" TEXT NOT NULL,
    "channelId" "PaymentChannelId" NOT NULL,
    "label" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "paymentDueDate" TIMESTAMP(3),
    "qrisRef" TEXT,

    CONSTRAINT "SalePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "referenceType" "LedgerReferenceType" NOT NULL,
    "purchaseInvoiceId" TEXT,
    "saleInvoiceId" TEXT,
    "accountPath" TEXT NOT NULL,
    "debit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "ownerId" TEXT NOT NULL DEFAULT '-',
    "notes" TEXT,
    "userCreatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Apotek_code_key" ON "Apotek"("code");

-- CreateIndex
CREATE INDEX "Warehouse_apotekId_idx" ON "Warehouse"("apotekId");

-- CreateIndex
CREATE UNIQUE INDEX "Warehouse_apotekId_name_key" ON "Warehouse"("apotekId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "RackLocation_warehouseId_code_key" ON "RackLocation"("warehouseId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Tax_apotekId_code_key" ON "Tax"("apotekId", "code");

-- CreateIndex
CREATE INDEX "CashierSession_apotekId_isClosed_idx" ON "CashierSession"("apotekId", "isClosed");

-- CreateIndex
CREATE UNIQUE INDEX "CashierSession_apotekId_code_key" ON "CashierSession"("apotekId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Category_apotekId_name_key" ON "Category"("apotekId", "name");

-- CreateIndex
CREATE INDEX "Product_apotekId_barcode_idx" ON "Product"("apotekId", "barcode");

-- CreateIndex
CREATE INDEX "Product_apotekId_name_idx" ON "Product"("apotekId", "name");

-- CreateIndex
CREATE INDEX "Product_apotekId_updatedAt_idx" ON "Product"("apotekId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Product_apotekId_sku_key" ON "Product"("apotekId", "sku");

-- CreateIndex
CREATE INDEX "PackagingUnit_productId_isDefault_idx" ON "PackagingUnit"("productId", "isDefault");

-- CreateIndex
CREATE UNIQUE INDEX "PackagingUnit_productId_code_key" ON "PackagingUnit"("productId", "code");

-- CreateIndex
CREATE INDEX "PriceSellTier_productId_channel_minQty_idx" ON "PriceSellTier"("productId", "channel", "minQty");

-- CreateIndex
CREATE INDEX "PriceBuyHistory_productId_suppliedAt_idx" ON "PriceBuyHistory"("productId", "suppliedAt" DESC);

-- CreateIndex
CREATE INDEX "Contact_apotekId_contactType_name_idx" ON "Contact"("apotekId", "contactType", "name");

-- CreateIndex
CREATE INDEX "Contact_apotekId_updatedAt_idx" ON "Contact"("apotekId", "updatedAt");

-- CreateIndex
CREATE INDEX "CustomerProfile_memberId_idx" ON "CustomerProfile"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerProfile_apotekId_medicalRecordCode_key" ON "CustomerProfile"("apotekId", "medicalRecordCode");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerProfile_apotekId_contactCode_key" ON "CustomerProfile"("apotekId", "contactCode");

-- CreateIndex
CREATE INDEX "PhysicianProfile_sip_idx" ON "PhysicianProfile"("sip");

-- CreateIndex
CREATE INDEX "PurchaseInvoice_apotekId_invoiceDate_idx" ON "PurchaseInvoice"("apotekId", "invoiceDate");

-- CreateIndex
CREATE INDEX "PurchaseInvoice_apotekId_paymentDueDate_idx" ON "PurchaseInvoice"("apotekId", "paymentDueDate");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseInvoice_apotekId_invoiceCode_supplierId_key" ON "PurchaseInvoice"("apotekId", "invoiceCode", "supplierId");

-- CreateIndex
CREATE UNIQUE INDEX "StockLot_purchaseInvoiceItemId_key" ON "StockLot"("purchaseInvoiceItemId");

-- CreateIndex
CREATE INDEX "StockLot_apotekId_productId_warehouseId_expireDate_qtyRemai_idx" ON "StockLot"("apotekId", "productId", "warehouseId", "expireDate" ASC, "qtyRemaining");

-- CreateIndex
CREATE INDEX "StockLot_apotekId_expireDate_idx" ON "StockLot"("apotekId", "expireDate");

-- CreateIndex
CREATE INDEX "StockLot_productId_batchCode_idx" ON "StockLot"("productId", "batchCode");

-- CreateIndex
CREATE INDEX "StockMutation_apotekId_productId_createdAt_idx" ON "StockMutation"("apotekId", "productId", "createdAt");

-- CreateIndex
CREATE INDEX "StockMutation_saleInvoiceId_idx" ON "StockMutation"("saleInvoiceId");

-- CreateIndex
CREATE INDEX "StockMutation_purchaseInvoiceId_idx" ON "StockMutation"("purchaseInvoiceId");

-- CreateIndex
CREATE INDEX "ConcoctionTemplate_apotekId_name_idx" ON "ConcoctionTemplate"("apotekId", "name");

-- CreateIndex
CREATE INDEX "PrescriptionFile_apotekId_handlingStatus_createdAt_idx" ON "PrescriptionFile"("apotekId", "handlingStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PrescriptionFile_apotekId_prescriptionCode_key" ON "PrescriptionFile"("apotekId", "prescriptionCode");

-- CreateIndex
CREATE INDEX "Prescription_apotekId_handlingStatus_updatedAt_idx" ON "Prescription"("apotekId", "handlingStatus", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Prescription_apotekId_prescriptionCode_key" ON "Prescription"("apotekId", "prescriptionCode");

-- CreateIndex
CREATE INDEX "SaleInvoice_apotekId_userCreatedAt_idx" ON "SaleInvoice"("apotekId", "userCreatedAt");

-- CreateIndex
CREATE INDEX "SaleInvoice_apotekId_sessionId_idx" ON "SaleInvoice"("apotekId", "sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "SaleInvoice_apotekId_sysInvoiceCode_key" ON "SaleInvoice"("apotekId", "sysInvoiceCode");

-- CreateIndex
CREATE INDEX "SaleItem_saleInvoiceId_idx" ON "SaleItem"("saleInvoiceId");

-- CreateIndex
CREATE INDEX "SaleItem_prescriptionId_idx" ON "SaleItem"("prescriptionId");

-- CreateIndex
CREATE INDEX "SalePayment_saleInvoiceId_idx" ON "SalePayment"("saleInvoiceId");

-- CreateIndex
CREATE INDEX "LedgerEntry_apotekId_accountPath_userCreatedAt_idx" ON "LedgerEntry"("apotekId", "accountPath", "userCreatedAt");

-- AddForeignKey
ALTER TABLE "Warehouse" ADD CONSTRAINT "Warehouse_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RackLocation" ADD CONSTRAINT "RackLocation_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tax" ADD CONSTRAINT "Tax_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierSession" ADD CONSTRAINT "CashierSession_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_rackLocationId_fkey" FOREIGN KEY ("rackLocationId") REFERENCES "RackLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES "Tax"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackagingUnit" ADD CONSTRAINT "PackagingUnit_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceSellTier" ADD CONSTRAINT "PriceSellTier_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceSellTier" ADD CONSTRAINT "PriceSellTier_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceBuyHistory" ADD CONSTRAINT "PriceBuyHistory_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceBuyHistory" ADD CONSTRAINT "PriceBuyHistory_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierProfile" ADD CONSTRAINT "SupplierProfile_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerProfile" ADD CONSTRAINT "CustomerProfile_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerProfile" ADD CONSTRAINT "CustomerProfile_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhysicianProfile" ADD CONSTRAINT "PhysicianProfile_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoice" ADD CONSTRAINT "PurchaseInvoice_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoice" ADD CONSTRAINT "PurchaseInvoice_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoice" ADD CONSTRAINT "PurchaseInvoice_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoice" ADD CONSTRAINT "PurchaseInvoice_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CashierSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceTax" ADD CONSTRAINT "PurchaseInvoiceTax_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "PurchaseInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceTax" ADD CONSTRAINT "PurchaseInvoiceTax_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES "Tax"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceItem" ADD CONSTRAINT "PurchaseInvoiceItem_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "PurchaseInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceItem" ADD CONSTRAINT "PurchaseInvoiceItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceItem" ADD CONSTRAINT "PurchaseInvoiceItem_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceItem" ADD CONSTRAINT "PurchaseInvoiceItem_basePackagingUnitId_fkey" FOREIGN KEY ("basePackagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseInvoiceItem" ADD CONSTRAINT "PurchaseInvoiceItem_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES "Tax"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_purchaseInvoiceItemId_fkey" FOREIGN KEY ("purchaseInvoiceItemId") REFERENCES "PurchaseInvoiceItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_stockLotId_fkey" FOREIGN KEY ("stockLotId") REFERENCES "StockLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "PurchaseInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_saleInvoiceId_fkey" FOREIGN KEY ("saleInvoiceId") REFERENCES "SaleInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMutation" ADD CONSTRAINT "StockMutation_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConcoctionTemplate" ADD CONSTRAINT "ConcoctionTemplate_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConcoctionIngredient" ADD CONSTRAINT "ConcoctionIngredient_concoctionId_fkey" FOREIGN KEY ("concoctionId") REFERENCES "ConcoctionTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConcoctionIngredient" ADD CONSTRAINT "ConcoctionIngredient_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConcoctionIngredient" ADD CONSTRAINT "ConcoctionIngredient_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionFile" ADD CONSTRAINT "PrescriptionFile_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionFile" ADD CONSTRAINT "PrescriptionFile_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionFile" ADD CONSTRAINT "PrescriptionFile_physicianId_fkey" FOREIGN KEY ("physicianId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionFileItem" ADD CONSTRAINT "PrescriptionFileItem_prescriptionFileId_fkey" FOREIGN KEY ("prescriptionFileId") REFERENCES "PrescriptionFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionFileItem" ADD CONSTRAINT "PrescriptionFileItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionFileItem" ADD CONSTRAINT "PrescriptionFileItem_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_prescriptionFileId_fkey" FOREIGN KEY ("prescriptionFileId") REFERENCES "PrescriptionFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_physicianId_fkey" FOREIGN KEY ("physicianId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionConcoction" ADD CONSTRAINT "PrescriptionConcoction_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionConcoction" ADD CONSTRAINT "PrescriptionConcoction_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ConcoctionTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionConcoctionComponent" ADD CONSTRAINT "PrescriptionConcoctionComponent_prescriptionConcoctionId_fkey" FOREIGN KEY ("prescriptionConcoctionId") REFERENCES "PrescriptionConcoction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionConcoctionComponent" ADD CONSTRAINT "PrescriptionConcoctionComponent_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionConcoctionComponent" ADD CONSTRAINT "PrescriptionConcoctionComponent_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleInvoice" ADD CONSTRAINT "SaleInvoice_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleInvoice" ADD CONSTRAINT "SaleInvoice_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleInvoice" ADD CONSTRAINT "SaleInvoice_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CashierSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleInvoice" ADD CONSTRAINT "SaleInvoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleInvoice" ADD CONSTRAINT "SaleInvoice_physicianId_fkey" FOREIGN KEY ("physicianId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_saleInvoiceId_fkey" FOREIGN KEY ("saleInvoiceId") REFERENCES "SaleInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_packagingUnitId_fkey" FOREIGN KEY ("packagingUnitId") REFERENCES "PackagingUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_priceSellTierId_fkey" FOREIGN KEY ("priceSellTierId") REFERENCES "PriceSellTier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_prescriptionConcoctionId_fkey" FOREIGN KEY ("prescriptionConcoctionId") REFERENCES "PrescriptionConcoction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES "Tax"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_saleInvoiceId_fkey" FOREIGN KEY ("saleInvoiceId") REFERENCES "SaleInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "PurchaseInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_saleInvoiceId_fkey" FOREIGN KEY ("saleInvoiceId") REFERENCES "SaleInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
