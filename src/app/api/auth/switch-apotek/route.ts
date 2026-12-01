import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getApotekContext, SESSION_COOKIE_NAME } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import { switchApotekSchema } from "@/lib/validation/auth";
import { switchActiveApotek } from "@/server/auth/service";

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) {
      throw new AppError(401, "UNAUTHORIZED", "Sesi login tidak ditemukan.");
    }
    const { apotekId } = switchApotekSchema.parse(await req.json());
    const switched = await switchActiveApotek(ctx, rawToken, apotekId);
    return ok(switched);
  } catch (error) {
    return handleRouteError(error);
  }
}
