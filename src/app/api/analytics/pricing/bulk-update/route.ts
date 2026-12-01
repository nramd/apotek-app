import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { bulkPriceUpdateSchema } from "@/lib/validation/analytics";
import { bulkUpdateProductPrices } from "@/server/analytics/mutations";
import { recordAuditLog } from "@/server/audit/log";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    requireActiveSubscriptionWrite(ctx);
    const input = bulkPriceUpdateSchema.parse(await req.json());
    const updated = await bulkUpdateProductPrices(ctx, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.PRICING_BULK_UPDATE,
      entityType: "PriceSellTier",
      summary: `Update harga massal untuk ${updated.updatedCount} produk`,
      metadata: { updatedCount: updated.updatedCount },
      req,
    });

    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
