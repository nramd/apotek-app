import { AuditAction } from "@prisma/client";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  SESSION_COOKIE_NAME,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { changePasswordSchema } from "@/lib/validation/auth";
import { recordAuditLog } from "@/server/audit/log";
import { changeOwnPassword } from "@/server/auth/service";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();
    const input = changePasswordSchema.parse(await req.json());

    await changeOwnPassword(ctx, rawToken, input);

    await recordAuditLog({
      apotekId: ctx.apotek.id,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      userRole: ctx.user.role,
      action: AuditAction.AUTH_PASSWORD_CHANGE,
      entityType: "User",
      entityId: ctx.user.id,
      summary: `Perubahan password mandiri oleh ${ctx.user.fullName} (${ctx.user.email})`,
      req,
    });

    return ok({ changed: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
