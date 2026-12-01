import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { productPromoCreateSchema } from "@/lib/validation/promo";
import {
  createProductPromo,
  listProductPromos,
} from "@/server/promo/discounts";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "true";
    const items = await listProductPromos(ctx, { activeOnly });
    return ok(items);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PROMO_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const input = productPromoCreateSchema.parse(await req.json());
    const created = await createProductPromo(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
