import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { cashierSessionOpenSchema } from "@/lib/validation/settings";
import { openCashierSession } from "@/server/sessions/mutations";
import { getSessionDashboard } from "@/server/sessions/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const data = await getSessionDashboard(ctx);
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
    const payload = cashierSessionOpenSchema.parse(await req.json());
    const created = await openCashierSession(ctx, payload);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
