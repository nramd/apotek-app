import "server-only";
import {
  CashTransactionCategory,
  CashTransactionType,
  LedgerReferenceType,
  PaymentChannelId,
  Prisma,
  ReturnSettlementType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ReceivablePaymentCreateInput } from "@/lib/validation/finance";
import { recordCashMovement } from "@/server/finance/cashbook";
import type {
  DebtSettlementStatus,
  ReceivableInvoiceDto,
  ReceivablePaymentDto,
  ReceivableTtpDto,
} from "@/server/finance/dto";
import { nextSequence } from "@/server/sequence";

function resolveStatus(
  remaining: Prisma.Decimal,
  paid: Prisma.Decimal,
  dueDateStr: string,
  todayStr: string,
): DebtSettlementStatus {
  if (remaining.lte(0)) return "PAID";
  if (dueDateStr < todayStr) return "OVERDUE";
  if (paid.gt(0)) return "PARTIAL";
  return "UNPAID";
}

function defaultDueDateStr(saleDate: Date): string {
  const d = new Date(saleDate.getTime());
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString().slice(0, 10);
}

export async function listReceivables(
  ctx: ApotekContext,
  filters?: { q?: string; status?: DebtSettlementStatus },
): Promise<{
  invoices: ReceivableInvoiceDto[];
  payments: ReceivablePaymentDto[];
  summary: { totalReceivable: string; totalOverdue: string; totalCollected: string };
}> {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const [invoices, paymentHistory] = await Promise.all([
    prisma.saleInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isVoided: false,
        payments: {
          some: { channelId: PaymentChannelId.CREDIT, amount: { gt: 0 } },
        },
        ...(filters?.q
          ? {
              OR: [
                { sysInvoiceCode: { contains: filters.q, mode: "insensitive" } },
                { extInvoiceCode: { contains: filters.q, mode: "insensitive" } },
                {
                  customer: {
                    is: { name: { contains: filters.q, mode: "insensitive" } },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ userCreatedAt: "desc" }],
      take: 150,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        payments: { where: { channelId: PaymentChannelId.CREDIT } },
        saleReturns: {
          where: { settlementType: ReturnSettlementType.CREDIT_NOTE },
          select: { totalRefund: true },
        },
        receivablePayments: {
          orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
          include: {
            cashAccount: { select: { name: true } },
          },
        },
      },
    }),
    prisma.receivablePayment.findMany({
      where: { apotekId: ctx.apotek.id },
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        saleInvoice: { select: { sysInvoiceCode: true } },
        customer: { select: { name: true } },
        cashAccount: { select: { name: true } },
      },
    }),
  ]);

  let totalReceivable = D(0);
  let totalOverdue = D(0);
  let totalCollected = D(0);

  const mappedInvoices: ReceivableInvoiceDto[] = [];

  for (const inv of invoices) {
    if (!inv.customer) continue;
    const creditOriginal = inv.payments.reduce(
      (acc, p) => roundMoney(acc.add(D(p.amount))),
      D(0),
    );
    const creditReturn = inv.saleReturns.reduce(
      (acc, r) => roundMoney(acc.add(D(r.totalRefund))),
      D(0),
    );
    const paid = inv.receivablePayments.reduce(
      (acc, p) => roundMoney(acc.add(D(p.amount))),
      D(0),
    );
    const remaining = Prisma.Decimal.max(
      D(0),
      roundMoney(creditOriginal.sub(creditReturn).sub(paid)),
    );

    const dueDate =
      inv.payments.find((p) => p.paymentDueDate !== null)?.paymentDueDate ?? null;
    const dueStr = dueDate
      ? dueDate.toISOString().slice(0, 10)
      : defaultDueDateStr(inv.userCreatedAt);
    const st = resolveStatus(remaining, paid, dueStr, todayStr);

    totalReceivable = roundMoney(totalReceivable.add(remaining));
    totalCollected = roundMoney(totalCollected.add(paid));
    if (st === "OVERDUE") {
      totalOverdue = roundMoney(totalOverdue.add(remaining));
    }

    if (filters?.status && st !== filters.status) continue;

    mappedInvoices.push({
      id: inv.id,
      sysInvoiceCode: inv.sysInvoiceCode,
      extInvoiceCode: inv.extInvoiceCode,
      customerId: inv.customer.id,
      customerName: inv.customer.name,
      customerPhone: inv.customer.phone,
      saleDate: inv.userCreatedAt.toISOString().slice(0, 10),
      dueDate: dueStr,
      creditOriginal: creditOriginal.toFixed(2),
      creditReturnAmount: creditReturn.toFixed(2),
      paidAmount: paid.toFixed(2),
      remainingAmount: remaining.toFixed(2),
      status: st,
      payments: inv.receivablePayments.map((p) => ({
        id: p.id,
        code: p.code,
        saleInvoiceId: p.saleInvoiceId,
        sysInvoiceCode: inv.sysInvoiceCode,
        customerId: p.customerId,
        customerName: inv.customer!.name,
        cashAccountId: p.cashAccountId,
        cashAccountName: p.cashAccount.name,
        paymentDate: p.paymentDate.toISOString().slice(0, 10),
        amount: p.amount.toFixed(2),
        channelId: p.channelId,
        referenceNo: p.referenceNo,
        notes: p.notes,
      })),
    });
  }

  return {
    invoices: mappedInvoices,
    payments: paymentHistory.map((p) => ({
      id: p.id,
      code: p.code,
      saleInvoiceId: p.saleInvoiceId,
      sysInvoiceCode: p.saleInvoice.sysInvoiceCode,
      customerId: p.customerId,
      customerName: p.customer.name,
      cashAccountId: p.cashAccountId,
      cashAccountName: p.cashAccount.name,
      paymentDate: p.paymentDate.toISOString().slice(0, 10),
      amount: p.amount.toFixed(2),
      channelId: p.channelId,
      referenceNo: p.referenceNo,
      notes: p.notes,
    })),
    summary: {
      totalReceivable: totalReceivable.toFixed(2),
      totalOverdue: totalOverdue.toFixed(2),
      totalCollected: totalCollected.toFixed(2),
    },
  };
}

export async function getReceivableTtpDetail(
  ctx: ApotekContext,
  saleInvoiceId: string,
): Promise<ReceivableTtpDto> {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const inv = await prisma.saleInvoice.findFirst({
    where: { id: saleInvoiceId, apotekId: ctx.apotek.id, isVoided: false },
    include: {
      customer: { select: { id: true, name: true, address: true, phone: true } },
      payments: { where: { channelId: PaymentChannelId.CREDIT } },
      saleReturns: {
        where: { settlementType: ReturnSettlementType.CREDIT_NOTE },
        select: { totalRefund: true },
      },
      receivablePayments: {
        orderBy: [{ paymentDate: "asc" }, { createdAt: "asc" }],
        include: { cashAccount: { select: { name: true } } },
      },
    },
  });

  if (!inv || !inv.customer || inv.payments.length === 0) {
    throw new AppError(
      404,
      "RECEIVABLE_NOT_FOUND",
      "Faktur piutang pelanggan tidak ditemukan.",
    );
  }

  const creditOriginal = inv.payments.reduce(
    (acc, p) => roundMoney(acc.add(D(p.amount))),
    D(0),
  );
  const creditReturn = inv.saleReturns.reduce(
    (acc, r) => roundMoney(acc.add(D(r.totalRefund))),
    D(0),
  );
  const paid = inv.receivablePayments.reduce(
    (acc, p) => roundMoney(acc.add(D(p.amount))),
    D(0),
  );
  const remaining = Prisma.Decimal.max(
    D(0),
    roundMoney(creditOriginal.sub(creditReturn).sub(paid)),
  );
  const dueDate =
    inv.payments.find((p) => p.paymentDueDate !== null)?.paymentDueDate ?? null;
  const dueStr = dueDate
    ? dueDate.toISOString().slice(0, 10)
    : defaultDueDateStr(inv.userCreatedAt);

  return {
    saleInvoiceId: inv.id,
    sysInvoiceCode: inv.sysInvoiceCode,
    extInvoiceCode: inv.extInvoiceCode,
    saleDate: inv.userCreatedAt.toISOString().slice(0, 10),
    dueDate: dueStr,
    customerName: inv.customer.name,
    customerAddress: inv.customer.address,
    customerPhone: inv.customer.phone,
    grandTotal: inv.grandTotal.toFixed(2),
    creditOriginal: creditOriginal.toFixed(2),
    creditReturnAmount: creditReturn.toFixed(2),
    paidAmount: paid.toFixed(2),
    remainingAmount: remaining.toFixed(2),
    status: resolveStatus(remaining, paid, dueStr, todayStr),
    payments: inv.receivablePayments.map((p) => ({
      id: p.id,
      code: p.code,
      saleInvoiceId: inv.id,
      sysInvoiceCode: inv.sysInvoiceCode,
      customerId: p.customerId,
      customerName: inv.customer!.name,
      cashAccountId: p.cashAccountId,
      cashAccountName: p.cashAccount.name,
      paymentDate: p.paymentDate.toISOString().slice(0, 10),
      amount: p.amount.toFixed(2),
      channelId: p.channelId,
      referenceNo: p.referenceNo,
      notes: p.notes,
    })),
  };
}

export async function createReceivablePayment(
  ctx: ApotekContext,
  input: ReceivablePaymentCreateInput,
): Promise<ReceivablePaymentDto> {
  const paymentDate = new Date(`${input.paymentDate}T00:00:00.000Z`);
  const yymmdd = input.paymentDate.replace(/-/g, "").slice(2);
  const payAmount = roundMoney(D(input.amount));

  const createdId = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        sysInvoiceCode: string;
        customerId: string | null;
        isVoided: boolean;
      }[]
    >`
      SELECT "id", "sysInvoiceCode", "customerId", "isVoided"
      FROM "SaleInvoice"
      WHERE "id" = ${input.saleInvoiceId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const inv = locked[0];
    if (!inv) {
      throw new AppError(404, "SALE_NOT_FOUND", "Struk / faktur penjualan tidak ditemukan.");
    }
    if (inv.isVoided) {
      throw new AppError(409, "SALE_VOIDED", "Struk yang sudah VOID tidak dapat dilunasi.");
    }
    if (!inv.customerId) {
      throw new AppError(400, "INVALID_CUSTOMER", "Faktur ini tidak memiliki pelanggan.");
    }

    const [creditAgg, returnAgg, paidAgg, customer] = await Promise.all([
      tx.salePayment.aggregate({
        where: { saleInvoiceId: inv.id, channelId: PaymentChannelId.CREDIT },
        _sum: { amount: true },
      }),
      tx.saleReturn.aggregate({
        where: {
          apotekId: ctx.apotek.id,
          saleInvoiceId: inv.id,
          settlementType: ReturnSettlementType.CREDIT_NOTE,
        },
        _sum: { totalRefund: true },
      }),
      tx.receivablePayment.aggregate({
        where: { apotekId: ctx.apotek.id, saleInvoiceId: inv.id },
        _sum: { amount: true },
      }),
      tx.contact.findUniqueOrThrow({
        where: { id: inv.customerId },
        select: { name: true },
      }),
    ]);

    const creditOriginal = D(creditAgg._sum.amount ?? 0);
    if (creditOriginal.lte(0)) {
      throw new AppError(
        409,
        "INVOICE_NOT_CREDIT",
        "Transaksi penjualan ini tidak memiliki porsi piutang kredit.",
      );
    }

    const creditReturn = D(returnAgg._sum.totalRefund ?? 0);
    const alreadyPaid = D(paidAgg._sum.amount ?? 0);
    const remaining = roundMoney(
      creditOriginal.sub(creditReturn).sub(alreadyPaid),
    );

    if (remaining.lte(0)) {
      throw new AppError(409, "RECEIVABLE_ALREADY_PAID", "Piutang faktur ini sudah lunas.");
    }
    if (payAmount.gt(remaining)) {
      throw new AppError(
        409,
        "OVERPAYMENT",
        `Nominal pelunasan (${payAmount.toFixed(2)}) melebihi sisa piutang (${remaining.toFixed(2)}).`,
      );
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `BYP-${yymmdd}`);
    const code = `BYP-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const payment = await tx.receivablePayment.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        saleInvoiceId: inv.id,
        customerId: inv.customerId,
        cashAccountId: input.cashAccountId,
        paymentDate,
        amount: payAmount,
        channelId: input.channelId,
        referenceNo: input.referenceNo ?? null,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
      },
      select: { id: true },
    });

    await recordCashMovement(tx, {
      apotekId: ctx.apotek.id,
      cashAccountId: input.cashAccountId,
      transactionType: CashTransactionType.IN,
      category: CashTransactionCategory.RECEIVABLE_PAYMENT,
      amount: payAmount,
      transactionDate: paymentDate,
      description: `Pelunasan piutang ${inv.sysInvoiceCode} (${customer.name})`,
      referenceCode: input.referenceNo ?? code,
      saleInvoiceId: inv.id,
      receivablePaymentId: payment.id,
      createdByUserId: ctx.userId,
    });

    await tx.ledgerEntry.createMany({
      data: [
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.RECEIVABLE_PAYMENT,
          saleInvoiceId: inv.id,
          accountPath: `asset/cash_account/${input.cashAccountId}`,
          debit: payAmount,
          credit: D(0),
          notes: `Terima piutang ${code} (${inv.sysInvoiceCode})`,
          userCreatedAt: paymentDate,
        },
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.RECEIVABLE_PAYMENT,
          saleInvoiceId: inv.id,
          accountPath: `asset/receivable/customers/${inv.customerId}`,
          debit: D(0),
          credit: payAmount,
          notes: `Pelunasan piutang ${code} (${customer.name})`,
          userCreatedAt: paymentDate,
        },
      ],
    });

    return payment.id;
  });

  const { payments } = await listReceivables(ctx);
  return payments.find((p) => p.id === createdId)!;
}
