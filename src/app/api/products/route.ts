import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok, okPage } from "@/lib/api/response";
import { productInput, productListQuery } from "@/lib/validation/product";
import { createProduct } from "@/server/products/mutations";
import { listProducts } from "@/server/products/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const query = productListQuery.parse({
      q: sp.get("q") ?? undefined,
      classification: sp.get("classification") || undefined,
      stock: sp.get("stock") || undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    const result = await listProducts(ctx, query);
    return okPage(result.items, result.meta);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = productInput.parse(body);
    const created = await createProduct(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
