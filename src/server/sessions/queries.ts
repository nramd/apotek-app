import "server-only";
import { PaymentChannelId } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export type SessionSummaryDto = {
  id: string;
  code: string;
  openedById: string;
  openedAt: string;
  closedAt: string | null;
  closedById: string | null;
  isClosed: boolean;
  openingCash: string;
  closingCashExpected: string | null;
  closingCashActual: string | null;
  cashVariance: string | null;
  notes: string | null;
  transactionCount: number;
};

export type ActiveSessionMetrics = {
  session: SessionSummaryDto;
  transactionCount: number;
  grossSales: string;
  totalChange: string;
  expectedDrawerCash: string;
  channelTotals: {
    channelId: PaymentChannelId;
    label: string;
    amount: string;
  }[];
};

export type SessionDashboardDto = {
  active: ActiveSessionMetrics | null;
  history: SessionSummaryDto[];
};

const CHANNEL_LABELS: Record<PaymentChannelId, string> = {
  PETTYCASH: "Tunai (Kasir)",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank",
  EDC: "Kartu Debit / EDC",
  CREDIT: "Kredit (Piutang)",
};

export async function getSessionDashboard(
  ctx: ApotekContext,
): Promise<SessionDashboardDto> {
  const sessions = await prisma.cashierSession.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { openedAt: "desc" },
    take: 30,
    include: {
      _count: {
        select: {
          saleInvoices: {
            where: { isVoided: false },
          },
        },
      },
    },
  });

  const history: SessionSummaryDto[] = sessions.map((s) => ({
    id: s.id,
    code: s.code,
    openedById: s.openedById,
    openedAt: s.openedAt.toISOString(),
    closedAt: s.closedAt ? s.closedAt.toISOString() : null,
    closedById: s.closedById,
    isClosed: s.isClosed,
    openingCash: s.openingCash.toFixed(2),
    closingCashExpected: s.closingCashExpected
      ? s.closingCashExpected.toFixed(2)
      : null,
    closingCashActual: s.closingCashActual
      ? s.closingCashActual.toFixed(2)
      : null,
    cashVariance: s.cashVariance ? s.cashVariance.toFixed(2) : null,
    notes: s.notes,
    transactionCount: s._count.saleInvoices,
  }));

  const activeDto = history.find((s) => !s.isClosed) ?? null;
  if (!activeDto) {
    return { active: null, history };
  }

  const invoices = await prisma.saleInvoice.findMany({
    where: {
      apotekId: ctx.apotek.id,
      sessionId: activeDto.id,
      isVoided: false,
    },
    select: {
      grandTotal: true,
      changeAmount: true,
      payments: {
        select: {
          channelId: true,
          amount: true,
        },
      },
    },
  });

  let grossSales = D(0);
  let totalChange = D(0);
  const byChannel: Record<PaymentChannelId, ReturnType<typeof D>> = {
    PETTYCASH: D(0),
    QRIS: D(0),
    BANK_TRANSFER: D(0),
    EDC: D(0),
    CREDIT: D(0),
  };

  for (const inv of invoices) {
    grossSales = roundMoney(grossSales.add(D(inv.grandTotal)));
    totalChange = roundMoney(totalChange.add(D(inv.changeAmount)));
    for (const p of inv.payments) {
      byChannel[p.channelId] = roundMoney(
        byChannel[p.channelId].add(D(p.amount)),
      );
    }
  }

  const expectedDrawerCash = roundMoney(
    D(activeDto.openingCash).add(byChannel.PETTYCASH).sub(totalChange),
  );

  const channelOrder: PaymentChannelId[] = [
    PaymentChannelId.PETTYCASH,
    PaymentChannelId.QRIS,
    PaymentChannelId.BANK_TRANSFER,
    PaymentChannelId.EDC,
    PaymentChannelId.CREDIT,
  ];

  return {
    active: {
      session: activeDto,
      transactionCount: invoices.length,
      grossSales: grossSales.toFixed(2),
      totalChange: totalChange.toFixed(2),
      expectedDrawerCash: expectedDrawerCash.toFixed(2),
      channelTotals: channelOrder.map((ch) => ({
        channelId: ch,
        label: CHANNEL_LABELS[ch],
        amount: byChannel[ch].toFixed(2),
      })),
    },
    history,
  };
}
