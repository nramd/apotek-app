import { ApotekRole } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { staffUpdateSchema } from "@/lib/validation/auth";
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
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
