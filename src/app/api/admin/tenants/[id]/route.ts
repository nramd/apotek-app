import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePlatformAdmin,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { tenantSubscriptionUpdateSchema } from "@/lib/validation/auth";
import { updateTenantSubscription } from "@/server/admin/tenants";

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
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
