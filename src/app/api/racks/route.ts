import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { rackLocationSchema } from "@/lib/validation/master";
import { createRack } from "@/server/master/mutations";
import { listRacks } from "@/server/master/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok(await listRacks(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const payload = rackLocationSchema.parse(await req.json());
    return ok(await createRack(ctx, payload), { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
