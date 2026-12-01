import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok, okPage } from "@/lib/api/response";
import {
  purchaseInvoiceInput,
  purchaseListQuery,
} from "@/lib/validation/purchasing";
import { createPurchaseInvoice } from "@/server/purchasing/mutations";
import { listPurchaseInvoices } from "@/server/purchasing/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    const sp = req.nextUrl.searchParams;
    const query = purchaseListQuery.parse({
      q: sp.get("q") ?? undefined,
      paymentMethod: sp.get("paymentMethod") || undefined,
      status: sp.get("status") || undefined,
      includeVoided: sp.get("includeVoided") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    const result = await listPurchaseInvoices(ctx, query);
    return okPage(result.items, result.meta);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = purchaseInvoiceInput.parse(body);
    const created = await createPurchaseInvoice(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
