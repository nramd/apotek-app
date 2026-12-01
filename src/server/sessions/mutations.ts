import "server-only";
import { PaymentChannelId, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  CashierSessionCloseInput,
  CashierSessionOpenInput,
} from "@/lib/validation/settings";
import { nextSequence } from "@/server/sequence";
import type { SessionSummaryDto } from "./queries";

function getWibYyMmDd(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "26";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}${m}${d}`;
}

export async function openCashierSession(
  ctx: ApotekContext,
  input: CashierSessionOpenInput,
): Promise<SessionSummaryDto> {
  return prisma.$transaction(async (tx) => {
    const existingOpen = await tx.cashierSession.findFirst({
      where: {
        apotekId: ctx.apotek.id,
        isClosed: false,
      },
      select: { id: true, code: true },
    });

    if (existingOpen) {
      throw new AppError(
        409,
        "SESSION_ALREADY_OPEN",
        `Masih ada sesi kasir aktif (${existingOpen.code}). Tutup sesi tersebut sebelum membuka sesi baru.`,
      );
    }

    const yymmdd = getWibYyMmDd();
    const seq = await nextSequence(tx, ctx.apotek.id, `SESSION_${yymmdd}`);
    const code = `B${yymmdd}-${String(seq).padStart(2, "0")}`;

    const created = await tx.cashierSession.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        openedById: ctx.userId,
        openingCash: new Prisma.Decimal(input.openingCash),
        notes: input.notes ?? null,
        isClosed: false,
      },
    });

    return {
      id: created.id,
      code: created.code,
      openedById: created.openedById,
      openedAt: created.openedAt.toISOString(),
      closedAt: null,
      closedById: null,
      isClosed: created.isClosed,
      openingCash: created.openingCash.toFixed(2),
      closingCashExpected: null,
      closingCashActual: null,
      cashVariance: null,
      notes: created.notes,
      transactionCount: 0,
    };
  });
}

export async function closeCashierSession(
  ctx: ApotekContext,
  sessionId: string,
  input: CashierSessionCloseInput,
): Promise<SessionSummaryDto> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        code: string;
        openedById: string;
        openedAt: Date;
        isClosed: boolean;
        openingCash: Prisma.Decimal;
      }[]
    >`
      SELECT "id", "code", "openedById", "openedAt", "isClosed", "openingCash"
      FROM "CashierSession"
      WHERE "id" = ${sessionId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const sessionRow = locked[0];
    if (!sessionRow) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Sesi kasir tidak ditemukan.");
    }

    if (sessionRow.isClosed) {
      throw new AppError(
        409,
        "SESSION_ALREADY_CLOSED",
        `Sesi kasir ${sessionRow.code} sudah ditutup sebelumnya.`,
      );
    }

    const invoices = await tx.saleInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        sessionId: sessionRow.id,
        isVoided: false,
      },
      select: {
        changeAmount: true,
        payments: {
          where: { channelId: PaymentChannelId.PETTYCASH },
          select: { amount: true },
        },
      },
    });

    let cashIn = D(0);
    let changeTotal = D(0);
    for (const inv of invoices) {
      changeTotal = roundMoney(changeTotal.add(D(inv.changeAmount)));
      for (const pay of inv.payments) {
        cashIn = roundMoney(cashIn.add(D(pay.amount)));
      }
    }

    const expected = roundMoney(
      D(sessionRow.openingCash).add(cashIn).sub(changeTotal),
    );
    const actual = roundMoney(D(input.closingCashActual));
    const variance = roundMoney(actual.sub(expected));

    const updated = await tx.cashierSession.update({
      where: { id: sessionRow.id },
      data: {
        isClosed: true,
        closedAt: new Date(),
        closedById: ctx.userId,
        closingCashExpected: expected,
        closingCashActual: actual,
        cashVariance: variance,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });

    return {
      id: updated.id,
      code: updated.code,
      openedById: updated.openedById,
      openedAt: updated.openedAt.toISOString(),
      closedAt: updated.closedAt ? updated.closedAt.toISOString() : null,
      closedById: updated.closedById,
      isClosed: updated.isClosed,
      openingCash: updated.openingCash.toFixed(2),
      closingCashExpected: updated.closingCashExpected?.toFixed(2) ?? null,
      closingCashActual: updated.closingCashActual?.toFixed(2) ?? null,
      cashVariance: updated.cashVariance?.toFixed(2) ?? null,
      notes: updated.notes,
      transactionCount: invoices.length,
    };
  });
}
