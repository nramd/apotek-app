import { AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePlatformAdmin,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { tenantCreateSchema } from "@/lib/validation/auth";
import { createTenantApotek, listAllTenants } from "@/server/admin/tenants";
import { recordAuditLog } from "@/server/audit/log";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    requirePlatformAdmin(ctx);
    const tenants = await listAllTenants();
    return ok(tenants);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePlatformAdmin(ctx);
    const input = tenantCreateSchema.parse(await req.json());
    const created = await createTenantApotek(input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.TENANT_CREATE,
      entityType: "Apotek",
      entityId: created.id,
      summary: `Onboarding tenant baru ${created.code} (${created.name}, paket ${created.planCode})`,
      metadata: {
        tenantCode: created.code,
        planCode: created.planCode,
        ownerEmail: created.ownerEmail,
      },
      req,
    });

    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
