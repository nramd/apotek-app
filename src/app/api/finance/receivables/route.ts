import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import type { DebtSettlementStatus } from "@/server/finance/dto";
import { listReceivables } from "@/server/finance/receivables";

const VALID_STATUSES = new Set<DebtSettlementStatus>([
  "UNPAID",
  "PARTIAL",
  "PAID",
  "OVERDUE",
]);

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "FINANCE_MANAGE");
    const sp = req.nextUrl.searchParams;
    const st = sp.get("status");
    const data = await listReceivables(ctx, {
      q: sp.get("q") || undefined,
      status:
        st && VALID_STATUSES.has(st as DebtSettlementStatus)
          ? (st as DebtSettlementStatus)
          : undefined,
    });
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
