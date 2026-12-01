import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { saleReturnInput } from "@/lib/validation/selling";
import { createSaleReturn, listSaleReturns } from "@/server/selling/returns";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const data = await listSaleReturns(ctx);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "POS_OPERATE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = saleReturnInput.parse(body);
    const created = await createSaleReturn(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
