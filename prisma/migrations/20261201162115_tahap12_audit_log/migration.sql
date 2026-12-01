-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('AUTH_LOGIN', 'AUTH_LOGOUT', 'SALE_VOID', 'PURCHASE_VOID', 'PRICING_BULK_UPDATE', 'STOCK_ADJUSTMENT', 'EXPIRED_DISPOSAL', 'STAFF_CREATE', 'STAFF_UPDATE', 'TENANT_CREATE', 'TENANT_UPDATE');

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "apotekId" TEXT NOT NULL,
    "userId" TEXT,
    "userEmail" TEXT NOT NULL,
    "userRole" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditLog_apotekId_createdAt_idx" ON "AuditLog"("apotekId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AuditLog_apotekId_action_idx" ON "AuditLog"("apotekId", "action");

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_apotekId_fkey" FOREIGN KEY ("apotekId") REFERENCES "Apotek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
