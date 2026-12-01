import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { productInput } from "@/lib/validation/product";
import { softDeleteProduct, updateProduct } from "@/server/products/mutations";
import { getProductDetail } from "@/server/products/queries";

export async function GET(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/products/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const product = await getProductDetail(ctx, id);
    return ok(product);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/products/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = productInput.parse(body);
    const updated = await updateProduct(ctx, id, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/products/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    await softDeleteProduct(ctx, id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
