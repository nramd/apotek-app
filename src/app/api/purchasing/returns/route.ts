import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { purchaseReturnInput } from "@/lib/validation/purchasing";
import {
  createPurchaseReturn,
  listPurchaseReturns,
} from "@/server/purchasing/returns";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    const data = await listPurchaseReturns(ctx);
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
    const input = purchaseReturnInput.parse(body);
    const created = await createPurchaseReturn(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
