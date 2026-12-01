import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { bulkPriceUpdateSchema } from "@/lib/validation/analytics";
import { bulkUpdateProductPrices } from "@/server/analytics/mutations";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const input = bulkPriceUpdateSchema.parse(await req.json());
    const updated = await bulkUpdateProductPrices(ctx, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
