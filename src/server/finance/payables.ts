import "server-only";
import {
  CashTransactionCategory,
  CashTransactionType,
  LedgerReferenceType,
  PaymentMethod,
  Prisma,
  PurchaseInvoiceStatus,
  ReturnSettlementType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { PayablePaymentCreateInput } from "@/lib/validation/finance";
import { recordCashMovement } from "@/server/finance/cashbook";
import type {
  DebtSettlementStatus,
  PayableInvoiceDto,
  PayablePaymentDto,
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

export async function listPayables(
  ctx: ApotekContext,
  filters?: { q?: string; status?: DebtSettlementStatus },
): Promise<{
  invoices: PayableInvoiceDto[];
  payments: PayablePaymentDto[];
  summary: { totalPayable: string; totalOverdue: string; totalPaid: string };
}> {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const [invoices, paymentHistory] = await Promise.all([
    prisma.purchaseInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        status: PurchaseInvoiceStatus.POSTED,
        isVoided: false,
        paymentMethod: PaymentMethod.KREDIT,
        ...(filters?.q
          ? {
              OR: [
                { invoiceCode: { contains: filters.q, mode: "insensitive" } },
                {
                  supplier: {
                    is: { name: { contains: filters.q, mode: "insensitive" } },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ paymentDueDate: "asc" }, { invoiceDate: "desc" }],
      take: 150,
      include: {
        supplier: { select: { name: true } },
        purchaseReturns: {
          where: { settlementType: ReturnSettlementType.CREDIT_NOTE },
          select: { totalValue: true },
        },
        payablePayments: {
          orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
          include: {
            cashAccount: { select: { name: true } },
          },
        },
      },
    }),
    prisma.payablePayment.findMany({
      where: { apotekId: ctx.apotek.id },
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        purchaseInvoice: { select: { invoiceCode: true } },
        supplier: { select: { name: true } },
        cashAccount: { select: { name: true } },
      },
    }),
  ]);

  let totalPayable = D(0);
  let totalOverdue = D(0);
  let totalPaidAll = D(0);

  const mappedInvoices: PayableInvoiceDto[] = [];

  for (const inv of invoices) {
    const original = D(inv.grandTotal);
    const creditReturn = inv.purchaseReturns.reduce(
      (acc, r) => roundMoney(acc.add(D(r.totalValue))),
      D(0),
    );
    const paid = inv.payablePayments.reduce(
      (acc, p) => roundMoney(acc.add(D(p.amount))),
      D(0),
    );
    const remaining = Prisma.Decimal.max(
      D(0),
      roundMoney(original.sub(creditReturn).sub(paid)),
    );
    const dueStr = inv.paymentDueDate.toISOString().slice(0, 10);
    const st = resolveStatus(remaining, paid, dueStr, todayStr);

    totalPayable = roundMoney(totalPayable.add(remaining));
    totalPaidAll = roundMoney(totalPaidAll.add(paid));
    if (st === "OVERDUE") {
      totalOverdue = roundMoney(totalOverdue.add(remaining));
    }

    if (filters?.status && st !== filters.status) continue;

    mappedInvoices.push({
      id: inv.id,
      invoiceCode: inv.invoiceCode,
      supplierId: inv.supplierId,
      supplierName: inv.supplier.name,
      invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
      paymentDueDate: dueStr,
      originalAmount: original.toFixed(2),
      creditReturnAmount: creditReturn.toFixed(2),
      paidAmount: paid.toFixed(2),
      remainingAmount: remaining.toFixed(2),
      status: st,
      payments: inv.payablePayments.map((p) => ({
        id: p.id,
        code: p.code,
        purchaseInvoiceId: p.purchaseInvoiceId,
        invoiceCode: inv.invoiceCode,
        supplierId: p.supplierId,
        supplierName: inv.supplier.name,
        cashAccountId: p.cashAccountId,
        cashAccountName: p.cashAccount.name,
        paymentDate: p.paymentDate.toISOString().slice(0, 10),
        amount: p.amount.toFixed(2),
        paymentMethod: p.paymentMethod,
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
      purchaseInvoiceId: p.purchaseInvoiceId,
      invoiceCode: p.purchaseInvoice.invoiceCode,
      supplierId: p.supplierId,
      supplierName: p.supplier.name,
      cashAccountId: p.cashAccountId,
      cashAccountName: p.cashAccount.name,
      paymentDate: p.paymentDate.toISOString().slice(0, 10),
      amount: p.amount.toFixed(2),
      paymentMethod: p.paymentMethod,
      referenceNo: p.referenceNo,
      notes: p.notes,
    })),
    summary: {
      totalPayable: totalPayable.toFixed(2),
      totalOverdue: totalOverdue.toFixed(2),
      totalPaid: totalPaidAll.toFixed(2),
    },
  };
}

export async function createPayablePayment(
  ctx: ApotekContext,
  input: PayablePaymentCreateInput,
): Promise<PayablePaymentDto> {
  const paymentDate = new Date(`${input.paymentDate}T00:00:00.000Z`);
  const yymmdd = input.paymentDate.replace(/-/g, "").slice(2);
  const payAmount = roundMoney(D(input.amount));

  const createdId = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        invoiceCode: string;
        supplierId: string;
        status: PurchaseInvoiceStatus;
        isVoided: boolean;
        paymentMethod: PaymentMethod;
        grandTotal: Prisma.Decimal;
      }[]
    >`
      SELECT "id", "invoiceCode", "supplierId", "status", "isVoided", "paymentMethod", "grandTotal"
      FROM "PurchaseInvoice"
      WHERE "id" = ${input.purchaseInvoiceId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const inv = locked[0];
    if (!inv) {
      throw new AppError(404, "PURCHASE_NOT_FOUND", "Faktur pembelian tidak ditemukan.");
    }
    if (inv.isVoided || inv.status !== PurchaseInvoiceStatus.POSTED) {
      throw new AppError(
        409,
        "INVOICE_NOT_PAYABLE",
        "Hanya faktur pembelian berstatus POSTED dan aktif yang dapat dibayar.",
      );
    }
    if (inv.paymentMethod !== PaymentMethod.KREDIT) {
      throw new AppError(
        409,
        "INVOICE_NOT_CREDIT",
        "Faktur ini bukan transaksi pembelian kredit.",
      );
    }

    const [returnAgg, paidAgg, supplier] = await Promise.all([
      tx.purchaseReturn.aggregate({
        where: {
          apotekId: ctx.apotek.id,
          purchaseInvoiceId: inv.id,
          settlementType: ReturnSettlementType.CREDIT_NOTE,
        },
        _sum: { totalValue: true },
      }),
      tx.payablePayment.aggregate({
        where: { apotekId: ctx.apotek.id, purchaseInvoiceId: inv.id },
        _sum: { amount: true },
      }),
      tx.contact.findUniqueOrThrow({
        where: { id: inv.supplierId },
        select: { name: true },
      }),
    ]);

    const creditReturn = D(returnAgg._sum.totalValue ?? 0);
    const alreadyPaid = D(paidAgg._sum.amount ?? 0);
    const remaining = roundMoney(
      D(inv.grandTotal).sub(creditReturn).sub(alreadyPaid),
    );

    if (remaining.lte(0)) {
      throw new AppError(409, "INVOICE_ALREADY_PAID", "Utang faktur ini sudah lunas.");
    }
    if (payAmount.gt(remaining)) {
      throw new AppError(
        409,
        "OVERPAYMENT",
        `Nominal bayar (${payAmount.toFixed(2)}) melebihi sisa utang (${remaining.toFixed(2)}).`,
      );
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `BYH-${yymmdd}`);
    const code = `BYH-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const payment = await tx.payablePayment.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        purchaseInvoiceId: inv.id,
        supplierId: inv.supplierId,
        cashAccountId: input.cashAccountId,
        paymentDate,
        amount: payAmount,
        paymentMethod: input.paymentMethod,
        referenceNo: input.referenceNo ?? null,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
      },
      select: { id: true },
    });

    await recordCashMovement(tx, {
      apotekId: ctx.apotek.id,
      cashAccountId: input.cashAccountId,
      transactionType: CashTransactionType.OUT,
      category: CashTransactionCategory.PAYABLE_PAYMENT,
      amount: payAmount,
      transactionDate: paymentDate,
      description: `Bayar utang ${inv.invoiceCode} (${supplier.name})`,
      referenceCode: input.referenceNo ?? code,
      purchaseInvoiceId: inv.id,
      payablePaymentId: payment.id,
      createdByUserId: ctx.userId,
    });

    await tx.ledgerEntry.createMany({
      data: [
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.PAYABLE_PAYMENT,
          purchaseInvoiceId: inv.id,
          accountPath: `liability/payableAccount/suppliers/${inv.supplierId}`,
          debit: payAmount,
          credit: D(0),
          notes: `Pelunasan utang ${code} (${inv.invoiceCode})`,
          userCreatedAt: paymentDate,
        },
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.PAYABLE_PAYMENT,
          purchaseInvoiceId: inv.id,
          accountPath: `asset/cash_account/${input.cashAccountId}`,
          debit: D(0),
          credit: payAmount,
          notes: `Kas keluar bayar utang ${code}`,
          userCreatedAt: paymentDate,
        },
      ],
    });

    return payment.id;
  });

  const { payments } = await listPayables(ctx);
  return payments.find((p) => p.id === createdId)!;
}
