import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { stockOpnameUpdateSchema } from "@/lib/validation/inventory";
import { updateStockOpnameDraft } from "@/server/inventory/mutations";
import { getStockOpnameDetail } from "@/server/inventory/queries";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    return ok(await getStockOpnameDetail(ctx, id));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    requireActiveSubscriptionWrite(ctx);
    const payload = stockOpnameUpdateSchema.parse(await req.json());
    return ok(await updateStockOpnameDraft(ctx, id, payload));
  } catch (error) {
    return handleRouteError(error);
  }
}
