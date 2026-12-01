import type { NextRequest } from "next/server";
import { getApotekContext, requirePermission } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { voucherValidateSchema } from "@/lib/validation/promo";
import { validateVoucherPreview } from "@/server/promo/vouchers";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "POS_OPERATE");
    const input = voucherValidateSchema.parse(await req.json());
    const result = await validateVoucherPreview(ctx, input);
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
