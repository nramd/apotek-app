import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok, okPage } from "@/lib/api/response";
import { saleInvoiceInput, saleListQuery } from "@/lib/validation/selling";
import { createSaleInvoice } from "@/server/selling/mutations";
import { listSaleInvoices } from "@/server/selling/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const query = saleListQuery.parse({
      q: sp.get("q") ?? undefined,
      includeVoided: sp.get("includeVoided") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    const result = await listSaleInvoices(ctx, query);
    return okPage(result.items, result.meta);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "POS_OPERATE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = saleInvoiceInput.parse(body);
    const created = await createSaleInvoice(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
