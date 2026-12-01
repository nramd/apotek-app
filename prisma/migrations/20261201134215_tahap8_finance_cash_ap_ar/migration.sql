-- CreateEnum
CREATE TYPE "CashAccountType" AS ENUM ('CASH', 'BANK', 'EWALLET');

-- CreateEnum
CREATE TYPE "CashTransactionType" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "CashTransactionCategory" AS ENUM ('SALES_RECEIPT', 'PURCHASE_PAYMENT', 'PAYABLE_PAYMENT', 'RECEIVABLE_PAYMENT', 'SALE_RETURN_REFUND', 'PURCHASE_RETURN_REFUND', 'TRANSFER_IN', 'TRANSFER_OUT', 'OPERATING_EXPENSE', 'OTHER_INCOME', 'OPENING_BALANCE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LedgerReferenceType" ADD VALUE 'CASH_TRANSACTION';
ALTER TYPE "LedgerReferenceType" ADD VALUE 'CASH_TRANSFER';
ALTER TYPE "LedgerReferenceType" ADD VALUE 'PAYABLE_PAYMENT';
ALTER TYPE "LedgerReferenceType" ADD VALUE 'RECEIVABLE_PAYMENT';

-- CreateTable
CREATE TABLE "CashAccount" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "accountType" "CashAccountType" NOT NULL DEFAULT 'CASH',
    "bankName" TEXT,
    "accountNumber" TEXT,
    "accountHolder" TEXT,
    "openingBalance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "currentBalance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentMethodConfig" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "channelId" "PaymentChannelId" NOT NULL,
    "label" TEXT NOT NULL,
    "cashAccountId" TEXT,
    "mdrPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMethodConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashTransaction" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "cashAccountId" TEXT NOT NULL,
    "transactionType" "CashTransactionType" NOT NULL,
    "category" "CashTransactionCategory" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "mdrFee" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "netAmount" DECIMAL(18,2) NOT NULL,
    "balanceAfter" DECIMAL(18,2) NOT NULL,
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "expenseCategory" TEXT,
    "referenceCode" TEXT,
    "saleInvoiceId" TEXT,
    "purchaseInvoiceId" TEXT,
    "payablePaymentId" TEXT,
    "receivablePaymentId" TEXT,
    "transferGroupId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayablePayment" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "purchaseInvoiceId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "cashAccountId" TEXT NOT NULL,
    "paymentDate" DATE NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'TRANSFER',
    "referenceNo" TEXT,
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayablePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReceivablePayment" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "saleInvoiceId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "cashAccountId" TEXT NOT NULL,
    "paymentDate" DATE NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "channelId" "PaymentChannelId" NOT NULL DEFAULT 'PETTYCASH',
    "referenceNo" TEXT,
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceivablePayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CashAccount_apotekId_isActive_idx" ON "CashAccount"("apotekId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CashAccount_apotekId_code_key" ON "CashAccount"("apotekId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethodConfig_apotekId_channelId_key" ON "PaymentMethodConfig"("apotekId", "channelId");

-- CreateIndex
CREATE INDEX "CashTransaction_apotekId_transactionDate_idx" ON "CashTransaction"("apotekId", "transactionDate");

-- CreateIndex
CREATE INDEX "CashTransaction_apotekId_cashAccountId_transactionDate_idx" ON "CashTransaction"("apotekId", "cashAccountId", "transactionDate");

-- CreateIndex
CREATE UNIQUE INDEX "CashTransaction_apotekId_code_key" ON "CashTransaction"("apotekId", "code");

-- CreateIndex
CREATE INDEX "PayablePayment_apotekId_purchaseInvoiceId_idx" ON "PayablePayment"("apotekId", "purchaseInvoiceId");

-- CreateIndex
CREATE INDEX "PayablePayment_apotekId_supplierId_paymentDate_idx" ON "PayablePayment"("apotekId", "supplierId", "paymentDate");

-- CreateIndex
CREATE UNIQUE INDEX "PayablePayment_apotekId_code_key" ON "PayablePayment"("apotekId", "code");

-- CreateIndex
CREATE INDEX "ReceivablePayment_apotekId_saleInvoiceId_idx" ON "ReceivablePayment"("apotekId", "saleInvoiceId");

-- CreateIndex
CREATE INDEX "ReceivablePayment_apotekId_customerId_paymentDate_idx" ON "ReceivablePayment"("apotekId", "customerId", "paymentDate");

-- CreateIndex
CREATE UNIQUE INDEX "ReceivablePayment_apotekId_code_key" ON "ReceivablePayment"("apotekId", "code");

-- AddForeignKey
ALTER TABLE "CashAccount" ADD CONSTRAINT "CashAccount_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMethodConfig" ADD CONSTRAINT "PaymentMethodConfig_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMethodConfig" ADD CONSTRAINT "PaymentMethodConfig_cashAccountId_fkey" FOREIGN KEY ("cashAccountId") REFERENCES "CashAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_cashAccountId_fkey" FOREIGN KEY ("cashAccountId") REFERENCES "CashAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_saleInvoiceId_fkey" FOREIGN KEY ("saleInvoiceId") REFERENCES "SaleInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "PurchaseInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_payablePaymentId_fkey" FOREIGN KEY ("payablePaymentId") REFERENCES "PayablePayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_receivablePaymentId_fkey" FOREIGN KEY ("receivablePaymentId") REFERENCES "ReceivablePayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_purchaseInvoiceId_fkey" FOREIGN KEY ("purchaseInvoiceId") REFERENCES "PurchaseInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_cashAccountId_fkey" FOREIGN KEY ("cashAccountId") REFERENCES "CashAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_saleInvoiceId_fkey" FOREIGN KEY ("saleInvoiceId") REFERENCES "SaleInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_cashAccountId_fkey" FOREIGN KEY ("cashAccountId") REFERENCES "CashAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
