import { ApotekRole } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { staffCreateSchema } from "@/lib/validation/auth";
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
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
