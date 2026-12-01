import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getStockCardReport } from "@/server/reports/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "REPORTS_FINANCIAL");
    const sp = req.nextUrl.searchParams;
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    const monthStart = `${todayStr.slice(0, 7)}-01`;
    const fromParam = sp.get("from") ?? "";
    const toParam = sp.get("to") ?? "";
    const from = /^\d{4}-\d{2}-\d{2}$/.test(fromParam) ? fromParam : monthStart;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(toParam) ? toParam : todayStr;
    const warehouseId = sp.get("warehouseId") || null;
    const productId = sp.get("productId") || null;

    const report = await getStockCardReport(ctx, {
      from,
      to,
      warehouseId,
      productId,
    });
    return ok(report);
  } catch (error) {
    return handleRouteError(error);
  }
}
