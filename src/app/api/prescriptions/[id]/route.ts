import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getPrescriptionDetail } from "@/server/prescriptions/queries";

export async function GET(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/prescriptions/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const rx = await getPrescriptionDetail(ctx, id);
    return ok(rx);
  } catch (error) {
    return handleRouteError(error);
  }
}
