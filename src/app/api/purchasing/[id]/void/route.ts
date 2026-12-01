import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { voidPurchaseInput } from "@/lib/validation/purchasing";
import { recordAuditLog } from "@/server/audit/log";
import { voidPurchaseInvoice } from "@/server/purchasing/mutations";

export async function POST(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/purchasing/[id]/void">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER, ApotekRole.APOTEKER]);
    requireActiveSubscriptionWrite(ctx);
    const input = voidPurchaseInput.parse(await req.json());
    const updated = await voidPurchaseInvoice(ctx, id, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.PURCHASE_VOID,
      entityType: "PurchaseInvoice",
      entityId: updated.id,
      summary: `Void faktur beli ${updated.invoiceCode} (${input.voidedNotes})`,
      metadata: {
        invoiceCode: updated.invoiceCode,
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
