import { AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { productImportBatchSchema } from "@/lib/validation/product-import";
import { recordAuditLog } from "@/server/audit/log";
import { importProductsBatch } from "@/server/products/import";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);

    const input = productImportBatchSchema.parse(await req.json());
    const result = await importProductsBatch(ctx, input);

    if (result.initialLotsCreated > 0) {
      await recordAuditLog({
        apotekId: ctx.apotek.id,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        userRole: ctx.user.role,
        action: AuditAction.STOCK_ADJUSTMENT,
        entityType: "ProductImport",
        summary: `Import CSV: ${result.importedCount} produk (${result.initialLotsCreated} batch saldo awal)`,
        metadata: {
          importedCount: result.importedCount,
          skippedCount: result.skippedCount,
          initialLotsCreated: result.initialLotsCreated,
        },
        req,
      });
    }

    return ok(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
