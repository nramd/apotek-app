import { ApotekRole, CashTransactionCategory, CashTransactionType } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requireRole,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { manualCashTransactionSchema } from "@/lib/validation/finance";
import {
  createManualCashTransaction,
  listCashTransactions,
} from "@/server/finance/cashbook";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const typeParam = sp.get("transactionType");
    const catParam = sp.get("category");
    const data = await listCashTransactions(ctx, {
      cashAccountId: sp.get("cashAccountId") || undefined,
      transactionType:
        typeParam && typeParam in CashTransactionType
          ? (typeParam as CashTransactionType)
          : undefined,
      category:
        catParam && catParam in CashTransactionCategory
          ? (catParam as CashTransactionCategory)
          : undefined,
      dateFrom: sp.get("dateFrom") || undefined,
      dateTo: sp.get("dateTo") || undefined,
    });
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requireRole(ctx, [ApotekRole.OWNER]);
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = manualCashTransactionSchema.parse(body);
    const created = await createManualCashTransaction(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
