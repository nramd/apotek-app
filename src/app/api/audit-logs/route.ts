import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import { getApotekContext, requireRole } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { listAuditLogs } from "@/server/audit/log";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    const sp = req.nextUrl.searchParams;
    const rawAction = sp.get("action");
    const action =
      rawAction && rawAction in AuditAction
        ? (rawAction as AuditAction)
        : undefined;
    const q = sp.get("q") || undefined;
    const rawLimit = Number(sp.get("limit") || 100);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 100;

    const result = await listAuditLogs(ctx, { action, q, limit });
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
