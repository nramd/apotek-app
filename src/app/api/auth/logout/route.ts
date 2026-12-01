import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { logoutByToken } from "@/server/auth/service";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    await logoutByToken(rawToken);
    cookieStore.delete(SESSION_COOKIE_NAME);
    return ok({ loggedOut: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
