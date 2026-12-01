import { AuditAction } from "@prisma/client";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getApotekContext, SESSION_COOKIE_NAME } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { recordAuditLog } from "@/server/audit/log";
import { logoutByToken } from "@/server/auth/service";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext().catch(() => null);
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    await logoutByToken(rawToken);
    cookieStore.delete(SESSION_COOKIE_NAME);

    if (ctx) {
      await recordAuditLog({
        apotekId: ctx.apotek.id,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        userRole: ctx.user.role,
        action: AuditAction.AUTH_LOGOUT,
        entityType: "User",
        entityId: ctx.user.id,
        summary: `Logout oleh ${ctx.user.fullName} (${ctx.user.email})`,
        req,
      });
    }

    return ok({ loggedOut: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
