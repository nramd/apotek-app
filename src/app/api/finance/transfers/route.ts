import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { cashTransferSchema } from "@/lib/validation/finance";
import { createCashTransfer } from "@/server/finance/cashbook";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const body = await req.json();
    const input = cashTransferSchema.parse(body);
    const created = await createCashTransfer(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
