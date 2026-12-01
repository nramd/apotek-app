import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { productBundleCreateSchema } from "@/lib/validation/promo";
import {
  createProductBundle,
  listProductBundles,
} from "@/server/promo/bundles";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "true";
    const items = await listProductBundles(ctx, { activeOnly });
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
    const input = productBundleCreateSchema.parse(await req.json());
    const created = await createProductBundle(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
