import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { stockAdjustmentCreateSchema } from "@/lib/validation/inventory";
import { createStockAdjustment } from "@/server/inventory/mutations";
import { listStockAdjustments } from "@/server/inventory/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok(await listStockAdjustments(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const payload = stockAdjustmentCreateSchema.parse(await req.json());
    const created = await createStockAdjustment(ctx, payload);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
