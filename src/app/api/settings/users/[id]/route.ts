import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { staffUpdateSchema } from "@/lib/validation/auth";
import { recordAuditLog } from "@/server/audit/log";
import { updateTenantUser } from "@/server/auth/service";

export async function PATCH(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/settings/users/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    requireActiveSubscriptionWrite(ctx);
    const input = staffUpdateSchema.parse(await req.json());
    const updated = await updateTenantUser(ctx, id, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.STAFF_UPDATE,
      entityType: "User",
      entityId: updated.userId,
      summary: `Update akun staf ${updated.fullName} (${updated.email})`,
      metadata: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(input.newPassword),
      },
      req,
    });

    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
