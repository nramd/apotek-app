import { AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { stockAdjustmentCreateSchema } from "@/lib/validation/inventory";
import { recordAuditLog } from "@/server/audit/log";
import { createStockAdjustment } from "@/server/inventory/mutations";
import { listStockAdjustments } from "@/server/inventory/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    return ok(await listStockAdjustments(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    requireActiveSubscriptionWrite(ctx);
    const payload = stockAdjustmentCreateSchema.parse(await req.json());
    const created = await createStockAdjustment(ctx, payload);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.STOCK_ADJUSTMENT,
      entityType: "StockAdjustment",
      entityId: created.id,
      summary: `Penyesuaian stok ${created.code} (${created.reason})`,
      metadata: { code: created.code, reason: created.reason },
      req,
    });

    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
