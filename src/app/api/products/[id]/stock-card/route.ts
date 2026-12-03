import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import { hasRolePermission } from "@/lib/auth/permissions";
import type { ProductStockCardRange } from "@/server/products/dto";
import { getProductStockCardDrawerData } from "@/server/products/queries";

export async function GET(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/products/[id]/stock-card">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const canRead =
      hasRolePermission(ctx.user.role, "MASTER_MANAGE") ||
      hasRolePermission(ctx.user.role, "INVENTORY_MUTATE") ||
      hasRolePermission(ctx.user.role, "PURCHASING_MANAGE") ||
      hasRolePermission(ctx.user.role, "ANALYTICS_MANAGE");
    if (!canRead) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Peran Anda tidak memiliki akses ke kartu stok produk.",
      );
    }

    const sp = req.nextUrl.searchParams;
    const rawRange = sp.get("range");
    const range: ProductStockCardRange =
      rawRange === "30d" || rawRange === "all" ? rawRange : "90d";
    const warehouseId = sp.get("warehouseId") || null;

    const data = await getProductStockCardDrawerData(ctx, id, {
      range,
      warehouseId,
    });
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
