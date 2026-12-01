import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { concoctionTemplateInput } from "@/lib/validation/prescription";
import { createConcoctionTemplate } from "@/server/prescriptions/mutations";
import { listConcoctionTemplates } from "@/server/prescriptions/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const templates = await listConcoctionTemplates(ctx);
    return ok(templates);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PRESCRIPTION_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const input = concoctionTemplateInput.parse(await req.json());
    const created = await createConcoctionTemplate(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
