import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { promoToggleActiveSchema } from "@/lib/validation/promo";
import { toggleProductPromo } from "@/server/promo/discounts";

export async function PATCH(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/promo/discounts/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PROMO_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const { isActive } = promoToggleActiveSchema.parse(await req.json());
    const updated = await toggleProductPromo(ctx, id, isActive);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
