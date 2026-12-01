import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import { getActiveLotsForWarehouse } from "@/server/inventory/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const warehouseId =
      req.nextUrl.searchParams.get("warehouseId") || ctx.warehouse.id;
    if (!warehouseId) {
      throw new AppError(400, "WAREHOUSE_REQUIRED", "warehouseId wajib diisi.");
    }
    const lots = await getActiveLotsForWarehouse(ctx, warehouseId);
    return ok(lots);
  } catch (error) {
    return handleRouteError(error);
  }
}
