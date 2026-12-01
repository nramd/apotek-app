import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { defectaAutoPoSchema } from "@/lib/validation/analytics";
import { createAutoPoFromDefecta } from "@/server/analytics/mutations";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const input = defectaAutoPoSchema.parse(await req.json());
    const created = await createAutoPoFromDefecta(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
