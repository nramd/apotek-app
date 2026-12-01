import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { purchaseOrderStatusInput } from "@/lib/validation/purchasing";
import {
  getPurchaseOrderDetail,
  updatePurchaseOrderStatus,
} from "@/server/purchasing/orders";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    const po = await getPurchaseOrderDetail(ctx, id);
    return ok(po);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = purchaseOrderStatusInput.parse(body);
    const updated = await updatePurchaseOrderStatus(ctx, id, input.status);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
