import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { receivablePaymentCreateSchema } from "@/lib/validation/finance";
import { createReceivablePayment } from "@/server/finance/receivables";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "FINANCE_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = receivablePaymentCreateSchema.parse(body);
    const created = await createReceivablePayment(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
