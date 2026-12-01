import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { cashAccountUpdateSchema } from "@/lib/validation/finance";
import { updateCashAccount } from "@/server/finance/accounts";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "FINANCE_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = cashAccountUpdateSchema.parse(body);
    const updated = await updateCashAccount(ctx, id, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
