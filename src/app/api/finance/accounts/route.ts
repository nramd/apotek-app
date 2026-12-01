import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { cashAccountCreateSchema } from "@/lib/validation/finance";
import { createCashAccount, listCashAccounts } from "@/server/finance/accounts";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const data = await listCashAccounts(ctx);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const body = await req.json();
    const input = cashAccountCreateSchema.parse(body);
    const created = await createCashAccount(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
