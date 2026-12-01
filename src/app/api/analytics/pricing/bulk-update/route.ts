import { ApotekRole } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { bulkPriceUpdateSchema } from "@/lib/validation/analytics";
import { bulkUpdateProductPrices } from "@/server/analytics/mutations";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    requireActiveSubscriptionWrite(ctx);
    const input = bulkPriceUpdateSchema.parse(await req.json());
    const updated = await bulkUpdateProductPrices(ctx, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
