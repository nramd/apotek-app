import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { stockTransferCreateSchema } from "@/lib/validation/inventory";
import { createStockTransfer } from "@/server/inventory/mutations";
import { listStockTransfers } from "@/server/inventory/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok(await listStockTransfers(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const payload = stockTransferCreateSchema.parse(await req.json());
    const created = await createStockTransfer(ctx, payload);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
