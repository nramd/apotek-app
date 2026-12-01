import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { taxSchema } from "@/lib/validation/master";
import { createTax } from "@/server/master/mutations";
import { listTaxes } from "@/server/master/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok(await listTaxes(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const payload = taxSchema.parse(await req.json());
    return ok(await createTax(ctx, payload), { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
