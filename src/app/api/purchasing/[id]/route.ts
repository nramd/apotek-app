import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getPurchaseInvoiceDetail } from "@/server/purchasing/queries";

export async function GET(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/purchasing/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    const invoice = await getPurchaseInvoiceDetail(ctx, id);
    return ok(invoice);
  } catch (error) {
    return handleRouteError(error);
  }
}
