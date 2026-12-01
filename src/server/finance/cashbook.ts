import "server-only";
import { randomUUID } from "node:crypto";
import {
  CashTransactionCategory,
  CashTransactionType,
  LedgerReferenceType,
  Prisma,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  CashTransferInput,
  ManualCashTransactionInput,
} from "@/lib/validation/finance";
import type {
  CashbookSummaryDto,
  CashTransactionDto,
} from "@/server/finance/dto";
import { nextSequence } from "@/server/sequence";

export type RecordCashMovementParams = {
  apotekId: string;
  cashAccountId: string;
  transactionType: CashTransactionType;
  category: CashTransactionCategory;
  amount: Prisma.Decimal | string;
  mdrFee?: Prisma.Decimal | string;
  transactionDate: Date;
  description: string;
  expenseCategory?: string | null;
  referenceCode?: string | null;
  saleInvoiceId?: string | null;
  purchaseInvoiceId?: string | null;
  payablePaymentId?: string | null;
  receivablePaymentId?: string | null;
  transferGroupId?: string | null;
  createdByUserId: string;
};

/**
 * Mencatat mutasi kas masuk/keluar secara atomik di dalam transaksi yang sedang berjalan.
 * Mengunci baris CashAccount menggunakan FOR UPDATE untuk menjaga saldo akurat.
 */
export async function recordCashMovement(
  tx: Prisma.TransactionClient,
  params: RecordCashMovementParams,
) {
  const locked = await tx.$queryRaw<
    { id: string; name: string; currentBalance: Prisma.Decimal; isActive: boolean }[]
  >`
    SELECT "id", "name", "currentBalance", "isActive"
    FROM "CashAccount"
    WHERE "id" = ${params.cashAccountId} AND "apotekId" = ${params.apotekId}
    FOR UPDATE
  `;

  const account = locked[0];
  if (!account) {
    throw new AppError(404, "CASH_ACCOUNT_NOT_FOUND", "Akun kas tidak ditemukan.");
  }
  if (!account.isActive) {
    throw new AppError(
      409,
      "CASH_ACCOUNT_INACTIVE",
      `Akun kas "${account.name}" tidak aktif.`,
    );
  }

  const amount = roundMoney(D(params.amount));
  const mdrFee = roundMoney(D(params.mdrFee ?? 0));
  const netAmount =
    params.transactionType === CashTransactionType.IN
      ? roundMoney(amount.sub(mdrFee))
      : amount;

  const balanceAfter =
    params.transactionType === CashTransactionType.IN
      ? roundMoney(D(account.currentBalance).add(netAmount))
      : roundMoney(D(account.currentBalance).sub(netAmount));

  await tx.cashAccount.update({
    where: { id: account.id },
    data: { currentBalance: balanceAfter },
  });

  const yymmdd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  })
    .format(params.transactionDate)
    .replace(/-/g, "")
    .slice(2);
  const seq = await nextSequence(tx, params.apotekId, `KAS-${yymmdd}`);
  const code = `KAS-${yymmdd}-${String(seq).padStart(3, "0")}`;

  return tx.cashTransaction.create({
    data: {
      apotekId: params.apotekId,
      code,
      cashAccountId: account.id,
      transactionType: params.transactionType,
      category: params.category,
      amount,
      mdrFee,
      netAmount,
      balanceAfter,
      transactionDate: params.transactionDate,
      description: params.description,
      expenseCategory: params.expenseCategory ?? null,
      referenceCode: params.referenceCode ?? null,
      saleInvoiceId: params.saleInvoiceId ?? null,
      purchaseInvoiceId: params.purchaseInvoiceId ?? null,
      payablePaymentId: params.payablePaymentId ?? null,
      receivablePaymentId: params.receivablePaymentId ?? null,
      transferGroupId: params.transferGroupId ?? null,
      createdByUserId: params.createdByUserId,
    },
  });
}

function slugifyCategory(val: string | null | undefined): string {
  const s = (val ?? "lainnya")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return s || "lainnya";
}

export async function createCashTransfer(
  ctx: ApotekContext,
  input: CashTransferInput,
) {
  const amount = roundMoney(D(input.amount));
  const transferDate = new Date(`${input.transferDate}T00:00:00.000Z`);
  const transferGroupId = randomUUID();

  return prisma.$transaction(async (tx) => {
    // Kunci dua baris CashAccount dalam urutan id terurut untuk mencegah deadlock
    const orderedIds = [input.fromAccountId, input.toAccountId].sort();
    const locked = await tx.$queryRaw<
      {
        id: string;
        code: string;
        name: string;
        currentBalance: Prisma.Decimal;
        isActive: boolean;
      }[]
    >`
      SELECT "id", "code", "name", "currentBalance", "isActive"
      FROM "CashAccount"
      WHERE "apotekId" = ${ctx.apotek.id} AND "id" IN (${Prisma.join(orderedIds)})
      ORDER BY "id" ASC
      FOR UPDATE
    `;

    const fromAcc = locked.find((a) => a.id === input.fromAccountId);
    const toAcc = locked.find((a) => a.id === input.toAccountId);

    if (!fromAcc || !toAcc) {
      throw new AppError(404, "CASH_ACCOUNT_NOT_FOUND", "Akun kas asal atau tujuan tidak ditemukan.");
    }
    if (!fromAcc.isActive || !toAcc.isActive) {
      throw new AppError(409, "CASH_ACCOUNT_INACTIVE", "Akun kas asal dan tujuan harus aktif.");
    }
    if (D(fromAcc.currentBalance).lt(amount)) {
      throw new AppError(
        409,
        "INSUFFICIENT_CASH_BALANCE",
        `Saldo "${fromAcc.name}" (${D(fromAcc.currentBalance).toFixed(2)}) tidak mencukupi untuk transfer ${amount.toFixed(2)}.`,
      );
    }

    const noteSuffix = input.notes ? ` (${input.notes})` : "";
    const outTx = await recordCashMovement(tx, {
      apotekId: ctx.apotek.id,
      cashAccountId: fromAcc.id,
      transactionType: CashTransactionType.OUT,
      category: CashTransactionCategory.TRANSFER_OUT,
      amount,
      transactionDate: transferDate,
      description: `Transfer ke ${toAcc.name}${noteSuffix}`,
      transferGroupId,
      createdByUserId: ctx.userId,
    });

    const inTx = await recordCashMovement(tx, {
      apotekId: ctx.apotek.id,
      cashAccountId: toAcc.id,
      transactionType: CashTransactionType.IN,
      category: CashTransactionCategory.TRANSFER_IN,
      amount,
      transactionDate: transferDate,
      description: `Transfer masuk dari ${fromAcc.name}${noteSuffix}`,
      transferGroupId,
      createdByUserId: ctx.userId,
    });

    await tx.ledgerEntry.createMany({
      data: [
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.CASH_TRANSFER,
          accountPath: `asset/cash_account/${toAcc.id}`,
          debit: amount,
          credit: D(0),
          notes: `Transfer kas ${outTx.code} -> ${inTx.code}`,
          userCreatedAt: transferDate,
        },
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.CASH_TRANSFER,
          accountPath: `asset/cash_account/${fromAcc.id}`,
          debit: D(0),
          credit: amount,
          notes: `Transfer kas ${outTx.code} -> ${inTx.code}`,
          userCreatedAt: transferDate,
        },
      ],
    });

    return { transferGroupId, outCode: outTx.code, inCode: inTx.code };
  });
}

export async function createManualCashTransaction(
  ctx: ApotekContext,
  input: ManualCashTransactionInput,
): Promise<CashTransactionDto> {
  const txDate = new Date(`${input.transactionDate}T00:00:00.000Z`);

  const createdId = await prisma.$transaction(async (tx) => {
    if (
      input.transactionType === CashTransactionType.OUT &&
      input.category !== CashTransactionCategory.OPERATING_EXPENSE
    ) {
      throw new AppError(
        400,
        "INVALID_CATEGORY",
        "Transaksi kas keluar manual harus berkategori OPERATING_EXPENSE.",
      );
    }
    if (
      input.transactionType === CashTransactionType.IN &&
      input.category !== CashTransactionCategory.OTHER_INCOME
    ) {
      throw new AppError(
        400,
        "INVALID_CATEGORY",
        "Transaksi kas masuk manual harus berkategori OTHER_INCOME.",
      );
    }

    const moved = await recordCashMovement(tx, {
      apotekId: ctx.apotek.id,
      cashAccountId: input.cashAccountId,
      transactionType: input.transactionType,
      category: input.category,
      amount: input.amount,
      transactionDate: txDate,
      description: input.description,
      expenseCategory: input.expenseCategory ?? null,
      referenceCode: input.referenceCode ?? null,
      createdByUserId: ctx.userId,
    });

    const amount = moved.amount;
    if (input.transactionType === CashTransactionType.OUT) {
      const slug = slugifyCategory(input.expenseCategory);
      await tx.ledgerEntry.createMany({
        data: [
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.CASH_TRANSACTION,
            accountPath: `expense/operating/${slug}`,
            debit: amount,
            credit: D(0),
            notes: `${moved.code}: ${input.description}`,
            userCreatedAt: txDate,
          },
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.CASH_TRANSACTION,
            accountPath: `asset/cash_account/${input.cashAccountId}`,
            debit: D(0),
            credit: amount,
            notes: `${moved.code}: ${input.description}`,
            userCreatedAt: txDate,
          },
        ],
      });
    } else {
      await tx.ledgerEntry.createMany({
        data: [
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.CASH_TRANSACTION,
            accountPath: `asset/cash_account/${input.cashAccountId}`,
            debit: amount,
            credit: D(0),
            notes: `${moved.code}: ${input.description}`,
            userCreatedAt: txDate,
          },
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.CASH_TRANSACTION,
            accountPath: "revenue/other_income",
            debit: D(0),
            credit: amount,
            notes: `${moved.code}: ${input.description}`,
            userCreatedAt: txDate,
          },
        ],
      });
    }

    return moved.id;
  });

  const { items } = await listCashTransactions(ctx, {});
  return items.find((i) => i.id === createdId)!;
}

export async function listCashTransactions(
  ctx: ApotekContext,
  filters?: {
    cashAccountId?: string;
    transactionType?: CashTransactionType;
    category?: CashTransactionCategory;
    dateFrom?: string;
    dateTo?: string;
  },
): Promise<{ items: CashTransactionDto[]; summary: CashbookSummaryDto }> {
  const where: Prisma.CashTransactionWhereInput = {
    apotekId: ctx.apotek.id,
    ...(filters?.cashAccountId ? { cashAccountId: filters.cashAccountId } : {}),
    ...(filters?.transactionType
      ? { transactionType: filters.transactionType }
      : {}),
    ...(filters?.category ? { category: filters.category } : {}),
    ...(filters?.dateFrom || filters?.dateTo
      ? {
          transactionDate: {
            ...(filters.dateFrom
              ? { gte: new Date(`${filters.dateFrom}T00:00:00.000Z`) }
              : {}),
            ...(filters.dateTo
              ? { lte: new Date(`${filters.dateTo}T23:59:59.999Z`) }
              : {}),
          },
        }
      : {}),
  };

  const rows = await prisma.cashTransaction.findMany({
    where,
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      cashAccount: { select: { code: true, name: true } },
    },
  });

  let totalIn = D(0);
  let totalOut = D(0);
  let totalOperatingExpense = D(0);
  let totalMdrFee = D(0);

  const items: CashTransactionDto[] = rows.map((r) => {
    if (r.transactionType === CashTransactionType.IN) {
      totalIn = roundMoney(totalIn.add(D(r.netAmount)));
    } else {
      totalOut = roundMoney(totalOut.add(D(r.netAmount)));
      if (r.category === CashTransactionCategory.OPERATING_EXPENSE) {
        totalOperatingExpense = roundMoney(
          totalOperatingExpense.add(D(r.netAmount)),
        );
      }
    }
    totalMdrFee = roundMoney(totalMdrFee.add(D(r.mdrFee)));

    return {
      id: r.id,
      code: r.code,
      cashAccountId: r.cashAccountId,
      cashAccountCode: r.cashAccount.code,
      cashAccountName: r.cashAccount.name,
      transactionType: r.transactionType,
      category: r.category,
      amount: r.amount.toFixed(2),
      mdrFee: r.mdrFee.toFixed(2),
      netAmount: r.netAmount.toFixed(2),
      balanceAfter: r.balanceAfter.toFixed(2),
      transactionDate: r.transactionDate.toISOString().slice(0, 10),
      description: r.description,
      expenseCategory: r.expenseCategory,
      referenceCode: r.referenceCode,
      transferGroupId: r.transferGroupId,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return {
    items,
    summary: {
      totalIn: totalIn.toFixed(2),
      totalOut: totalOut.toFixed(2),
      netFlow: roundMoney(totalIn.sub(totalOut)).toFixed(2),
      totalOperatingExpense: totalOperatingExpense.toFixed(2),
      totalMdrFee: totalMdrFee.toFixed(2),
    },
  };
}
