import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { expiredDisposalCreateSchema } from "@/lib/validation/inventory";
import { createExpiredDisposal } from "@/server/inventory/mutations";
import {
  listExpiredDisposals,
  listExpiringLots,
} from "@/server/inventory/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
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
    const payload = expiredDisposalCreateSchema.parse(await req.json());
    const created = await createExpiredDisposal(ctx, payload);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
