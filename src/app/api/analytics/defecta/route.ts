import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getDefectaAnalysis } from "@/server/analytics/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "ANALYTICS_MANAGE");
    const sp = req.nextUrl.searchParams;
    const periodDays = Number(sp.get("periodDays") || 30);
    const leadTimeDays = Number(sp.get("leadTimeDays") || 7);
    const targetCoverageDays = Number(sp.get("targetCoverageDays") || 14);
    const onlyNeeded = sp.get("onlyNeeded") === "true";

    const result = await getDefectaAnalysis(ctx, {
      periodDays: Number.isFinite(periodDays) ? periodDays : 30,
      leadTimeDays: Number.isFinite(leadTimeDays) ? leadTimeDays : 7,
      targetCoverageDays: Number.isFinite(targetCoverageDays)
        ? targetCoverageDays
        : 14,
      onlyNeeded,
    });
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
