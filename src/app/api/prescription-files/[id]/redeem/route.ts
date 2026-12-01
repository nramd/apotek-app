import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { redeemPrescriptionFileInput } from "@/lib/validation/prescription";
import { redeemPrescriptionFile } from "@/server/prescriptions/files";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "PRESCRIPTION_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = redeemPrescriptionFileInput.parse(body);
    const createdRx = await redeemPrescriptionFile(ctx, id, input);
    return ok(createdRx, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
