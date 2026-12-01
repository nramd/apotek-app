import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePlatformAdmin,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { tenantCreateSchema } from "@/lib/validation/auth";
import { createTenantApotek, listAllTenants } from "@/server/admin/tenants";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    requirePlatformAdmin(ctx);
    const tenants = await listAllTenants();
    return ok(tenants);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePlatformAdmin(ctx);
    const input = tenantCreateSchema.parse(await req.json());
    const created = await createTenantApotek(input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
