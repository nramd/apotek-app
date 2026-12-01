import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { apotekProfileUpdateSchema } from "@/lib/validation/settings";
import { updateApotekSettings } from "@/server/settings/mutations";
import { getApotekSettings } from "@/server/settings/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const data = await getApotekSettings(ctx);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "SETTINGS_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const payload = apotekProfileUpdateSchema.parse(await req.json());
    const data = await updateApotekSettings(ctx, payload);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
