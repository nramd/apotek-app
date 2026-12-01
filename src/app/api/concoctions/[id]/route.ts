import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError } from "@/lib/api/response";
import { softDeleteConcoctionTemplate } from "@/server/prescriptions/mutations";

export async function DELETE(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/concoctions/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PRESCRIPTION_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    await softDeleteConcoctionTemplate(ctx, id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
