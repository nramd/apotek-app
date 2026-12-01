import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getPricingAnalysis } from "@/server/analytics/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "ANALYTICS_MANAGE");
    const rawMin = Number(req.nextUrl.searchParams.get("minMarginPercent") || 15);
    const result = await getPricingAnalysis(
      ctx,
      Number.isFinite(rawMin) ? rawMin : 15,
    );
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
