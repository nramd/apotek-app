import { AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { expiredDisposalCreateSchema } from "@/lib/validation/inventory";
import { recordAuditLog } from "@/server/audit/log";
import { createExpiredDisposal } from "@/server/inventory/mutations";
import {
  listExpiredDisposals,
  listExpiringLots,
} from "@/server/inventory/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    const sp = req.nextUrl.searchParams;
    const warehouseId = sp.get("warehouseId") || undefined;
    const rawHorizon = sp.get("horizonDays");
    const horizonDays =
      rawHorizon && /^-?\d+$/.test(rawHorizon) ? Number(rawHorizon) : undefined;
    const q = sp.get("q") || undefined;

    const [lots, disposals] = await Promise.all([
      listExpiringLots(ctx, { warehouseId, horizonDays, q }),
      listExpiredDisposals(ctx),
    ]);

    return ok({ lots, disposals });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "INVENTORY_MUTATE");
    requireActiveSubscriptionWrite(ctx);
    const payload = expiredDisposalCreateSchema.parse(await req.json());
    const created = await createExpiredDisposal(ctx, payload);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.EXPIRED_DISPOSAL,
      entityType: "ExpiredDisposal",
      entityId: created.id,
      summary: `Pemusnahan batch kedaluwarsa ${created.code}`,
      metadata: { code: created.code },
      req,
    });

    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
