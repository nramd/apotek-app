import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { finalizeStockTransfer } from "@/server/inventory/mutations";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    requireActiveSubscriptionWrite(ctx);
    return ok(await finalizeStockTransfer(ctx, id));
  } catch (error) {
    return handleRouteError(error);
  }
}
