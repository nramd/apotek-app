import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { cashierSessionCloseSchema } from "@/lib/validation/settings";
import { closeCashierSession } from "@/server/sessions/mutations";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    const payload = cashierSessionCloseSchema.parse(await req.json());
    const closed = await closeCashierSession(ctx, id, payload);
    return ok(closed);
  } catch (error) {
    return handleRouteError(error);
  }
}
