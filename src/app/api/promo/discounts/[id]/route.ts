import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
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
    const { isActive } = promoToggleActiveSchema.parse(await req.json());
    const updated = await toggleProductPromo(ctx, id, isActive);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
