import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { loginSchema } from "@/lib/validation/auth";
import { loginWithPassword } from "@/server/auth/service";

export async function POST(req: NextRequest) {
  try {
    const input = loginSchema.parse(await req.json());
    const userAgent = req.headers.get("user-agent");
    const result = await loginWithPassword(input, userAgent);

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

    return ok({
      user: result.user,
      apotek: result.apotek,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
