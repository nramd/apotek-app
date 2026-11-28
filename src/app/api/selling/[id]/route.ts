import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getSaleInvoiceDetail } from "@/server/selling/queries";

export async function GET(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/selling/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const invoice = await getSaleInvoiceDetail(ctx, id);
    return ok(invoice);
  } catch (error) {
    return handleRouteError(error);
  }
}
