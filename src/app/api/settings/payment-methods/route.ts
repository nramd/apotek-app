import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { paymentMethodConfigsUpdateSchema } from "@/lib/validation/finance";
import {
  listPaymentMethodConfigs,
  updatePaymentMethodConfigs,
} from "@/server/finance/accounts";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const data = await listPaymentMethodConfigs(ctx);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "SETTINGS_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = paymentMethodConfigsUpdateSchema.parse(body);
    const updated = await updatePaymentMethodConfigs(ctx, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
