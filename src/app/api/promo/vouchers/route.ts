import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { voucherCreateSchema } from "@/lib/validation/promo";
import { createVoucher, listVouchers } from "@/server/promo/vouchers";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const items = await listVouchers(ctx);
    return ok(items);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PROMO_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const input = voucherCreateSchema.parse(await req.json());
    const created = await createVoucher(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
