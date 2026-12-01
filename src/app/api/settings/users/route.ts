import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { staffCreateSchema } from "@/lib/validation/auth";
import { recordAuditLog } from "@/server/audit/log";
import { createTenantUser, listTenantUsers } from "@/server/auth/service";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    const users = await listTenantUsers(ctx);
    return ok({
      maxUsers: ctx.apotek.maxUsers,
      activeCount: users.filter((u) => u.isActive).length,
      users,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    requireActiveSubscriptionWrite(ctx);
    const input = staffCreateSchema.parse(await req.json());
    const created = await createTenantUser(ctx, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.STAFF_CREATE,
      entityType: "User",
      entityId: created.userId,
      summary: `Tambah akun staf ${created.fullName} (${created.email}, role ${created.role})`,
      metadata: { targetEmail: created.email, role: created.role },
      req,
    });

    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
