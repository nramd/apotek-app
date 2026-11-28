import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { voidPurchaseInput } from "@/lib/validation/purchasing";
import { voidPurchaseInvoice } from "@/server/purchasing/mutations";

export async function POST(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/purchasing/[id]/void">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const input = voidPurchaseInput.parse(await req.json());
    const updated = await voidPurchaseInvoice(ctx, id, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
