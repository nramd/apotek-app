import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok, okPage } from "@/lib/api/response";
import {
  prescriptionInput,
  prescriptionListQuery,
} from "@/lib/validation/prescription";
import { createPrescription } from "@/server/prescriptions/mutations";
import { listPrescriptions } from "@/server/prescriptions/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const query = prescriptionListQuery.parse({
      q: sp.get("q") ?? undefined,
      status: sp.get("status") || undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    const result = await listPrescriptions(ctx, query);
    return okPage(result.items, result.meta);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PRESCRIPTION_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const input = prescriptionInput.parse(await req.json());
    const created = await createPrescription(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
