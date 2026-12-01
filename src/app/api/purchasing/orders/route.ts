import { PurchaseOrderStatus, PurchaseOrderType } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { purchaseOrderInput } from "@/lib/validation/purchasing";
import {
  createPurchaseOrder,
  listPurchaseOrders,
} from "@/server/purchasing/orders";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status");
    const typeParam = sp.get("poType");
    const data = await listPurchaseOrders(ctx, {
      q: sp.get("q") ?? undefined,
      status:
        statusParam && statusParam in PurchaseOrderStatus
          ? (statusParam as PurchaseOrderStatus)
          : undefined,
      poType:
        typeParam && typeParam in PurchaseOrderType
          ? (typeParam as PurchaseOrderType)
          : undefined,
    });
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = purchaseOrderInput.parse(body);
    const created = await createPurchaseOrder(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
