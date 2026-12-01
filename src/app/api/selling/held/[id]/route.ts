import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { deleteHeldSaleCart } from "@/server/selling/held";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "POS_OPERATE");
    requireActiveSubscriptionWrite(ctx);
    await deleteHeldSaleCart(ctx, id);
    return ok({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
