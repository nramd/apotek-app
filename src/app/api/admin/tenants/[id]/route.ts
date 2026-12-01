import { AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePlatformAdmin,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { tenantSubscriptionUpdateSchema } from "@/lib/validation/auth";
import { updateTenantSubscription } from "@/server/admin/tenants";
import { recordAuditLog } from "@/server/audit/log";

export async function PATCH(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/admin/tenants/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePlatformAdmin(ctx);
    const input = tenantSubscriptionUpdateSchema.parse(await req.json());
    const updated = await updateTenantSubscription(id, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.TENANT_UPDATE,
      entityType: "Apotek",
      entityId: updated.id,
      summary: `Update langganan tenant ${updated.code}: ${updated.planCode} (${updated.subscriptionStatus})`,
      metadata: {
        tenantCode: updated.code,
        planCode: updated.planCode,
        status: updated.subscriptionStatus,
        extendDays: input.extendDays ?? null,
      },
      req,
    });

    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
