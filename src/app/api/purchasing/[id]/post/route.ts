import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { postDraftPurchaseInvoice } from "@/server/purchasing/mutations";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const posted = await postDraftPurchaseInvoice(ctx, id);
    return ok(posted);
  } catch (error) {
    return handleRouteError(error);
  }
}
