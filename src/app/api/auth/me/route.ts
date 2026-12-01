import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok({
      user: ctx.user,
      apotek: ctx.apotek,
      warehouse: ctx.warehouse,
      memberships: ctx.memberships,
      isReadOnly: ctx.isReadOnly,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
