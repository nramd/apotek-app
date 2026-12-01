import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { warehouseSchema } from "@/lib/validation/master";
import { deleteWarehouse, updateWarehouse } from "@/server/master/mutations";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const payload = warehouseSchema.parse(await req.json());
    return ok(await updateWarehouse(ctx, id, payload));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    return ok(await deleteWarehouse(ctx, id));
  } catch (error) {
    return handleRouteError(error);
  }
}
