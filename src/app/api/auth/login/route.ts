import { AuditAction } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordLoginFailure,
} from "@/lib/auth/rate-limit";
import { loginSchema } from "@/lib/validation/auth";
import { recordAuditLog } from "@/server/audit/log";
import {
  loginWithPassword,
  lookupFailedLoginAuditTarget,
} from "@/server/auth/service";

function extractClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(req: NextRequest) {
  let emailKey: string | null = null;
  let ipKey: string | null = null;

  try {
    const input = loginSchema.parse(await req.json());
    const clientIp = extractClientIp(req);
    const normalizedEmail = input.email.trim().toLowerCase();
    ipKey = `ip:${clientIp}`;
    emailKey = `email:${normalizedEmail}`;

    const ipCheck = checkLoginRateLimit(ipKey);
    const emailCheck = checkLoginRateLimit(emailKey);
    if (!ipCheck.allowed || !emailCheck.allowed) {
      const retryAfterSec = Math.max(
        ipCheck.retryAfterSec,
        emailCheck.retryAfterSec,
      );
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${retryAfterSec} detik.`,
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSec) },
        },
      );
    }

    const userAgent = req.headers.get("user-agent");
    const result = await loginWithPassword(input, userAgent);

    clearLoginRateLimit(ipKey);
    clearLoginRateLimit(emailKey);

    const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol;
    const isHttps = proto.startsWith("https");

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, result.rawToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      expires: result.expiresAt,
    });

    await recordAuditLog({
      apotekId: result.apotek.id,
      userId: result.user.id,
      userEmail: result.user.email,
      userRole: result.user.role,
      action: AuditAction.AUTH_LOGIN,
      entityType: "User",
      entityId: result.user.id,
      summary: `Login berhasil oleh ${result.user.fullName} (${result.user.email})`,
      req,
    });

    return ok({
      user: result.user,
      apotek: result.apotek,
    });
  } catch (error) {
    if (
      error instanceof AppError &&
      error.code === "INVALID_CREDENTIALS" &&
      ipKey &&
      emailKey
    ) {
      recordLoginFailure(ipKey);
      recordLoginFailure(emailKey);

      const rawEmail = emailKey.slice("email:".length);
      const target = await lookupFailedLoginAuditTarget(rawEmail).catch(
        () => null,
      );
      if (target) {
        await recordAuditLog({
          apotekId: target.apotekId,
          userId: target.userId,
          userEmail: target.userEmail,
          userRole: target.userRole,
          action: AuditAction.AUTH_LOGIN_FAILED,
          entityType: "User",
          entityId: target.userId,
          summary: `Percobaan login gagal untuk ${target.userEmail}`,
          req,
        });
      }
    }

    return handleRouteError(error);
  }
}
