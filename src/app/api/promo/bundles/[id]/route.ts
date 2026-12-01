import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { promoToggleActiveSchema } from "@/lib/validation/promo";
import { toggleProductBundle } from "@/server/promo/bundles";

export async function PATCH(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/promo/bundles/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const { isActive } = promoToggleActiveSchema.parse(await req.json());
    const updated = await toggleProductBundle(ctx, id, isActive);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
