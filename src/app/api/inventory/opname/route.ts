import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { stockOpnameCreateSchema } from "@/lib/validation/inventory";
import { createStockOpname } from "@/server/inventory/mutations";
import { listStockOpnames } from "@/server/inventory/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok(await listStockOpnames(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const payload = stockOpnameCreateSchema.parse(await req.json());
    const created = await createStockOpname(ctx, payload);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
