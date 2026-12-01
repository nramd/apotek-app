import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { voidSaleInput } from "@/lib/validation/selling";
import { recordAuditLog } from "@/server/audit/log";
import { voidSaleInvoice } from "@/server/selling/mutations";

export async function POST(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/selling/[id]/void">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER, ApotekRole.APOTEKER]);
    requireActiveSubscriptionWrite(ctx);
    const input = voidSaleInput.parse(await req.json());
    const updated = await voidSaleInvoice(ctx, id, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.SALE_VOID,
      entityType: "SaleInvoice",
      entityId: updated.id,
      summary: `Void struk ${updated.sysInvoiceCode} (${input.voidedNotes})`,
      metadata: {
        sysInvoiceCode: updated.sysInvoiceCode,
        grandTotal: updated.grandTotal,
        reason: input.voidedNotes,
      },
      req,
    });

    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
