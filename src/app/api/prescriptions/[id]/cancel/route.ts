import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { cancelPrescription } from "@/server/prescriptions/mutations";

export async function POST(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/prescriptions/[id]/cancel">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PRESCRIPTION_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const updated = await cancelPrescription(ctx, id);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
