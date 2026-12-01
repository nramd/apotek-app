import "server-only";
import { Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { HeldSaleCartInput } from "@/lib/validation/selling";
import type { HeldSaleCartDto } from "@/server/selling/dto";
import { nextSequence } from "@/server/sequence";

export async function listHeldSaleCarts(
  ctx: ApotekContext,
): Promise<HeldSaleCartDto[]> {
  const rows = await prisma.heldSaleCart.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { customer: { select: { name: true } } },
  });

  return rows.map((h) => ({
    id: h.id,
    code: h.code,
    label: h.label,
    warehouseId: h.warehouseId,
    customerId: h.customerId,
    customerName: h.customer?.name ?? null,
    physicianId: h.physicianId,
    payload:
      typeof h.payload === "object" && h.payload !== null
        ? (h.payload as Record<string, unknown>)
        : {},
    grandTotalPreview: h.grandTotalPreview.toFixed(2),
    itemCount: h.itemCount,
    createdAt: h.createdAt.toISOString(),
  }));
}

export async function createHeldSaleCart(
  ctx: ApotekContext,
  input: HeldSaleCartInput,
): Promise<HeldSaleCartDto> {
  const todayWibStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const yymmdd = todayWibStr.replace(/-/g, "").slice(2);
  const warehouseId = input.warehouseId ?? ctx.warehouse.id;

  const heldId = await prisma.$transaction(async (tx) => {
    const seq = await nextSequence(tx, ctx.apotek.id, `HLD-${yymmdd}`);
    const code = `HLD-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const created = await tx.heldSaleCart.create({
      data: {
        apotekId: ctx.apotek.id,
        warehouseId,
        sessionId: ctx.cashierSession?.id ?? null,
        code,
        label: input.label,
        customerId: input.customerId ?? null,
        physicianId: input.physicianId ?? null,
        payload: input.payload as Prisma.InputJsonValue,
        grandTotalPreview: roundMoney(D(input.grandTotalPreview)),
        itemCount: input.itemCount,
        createdByUserId: ctx.userId,
      },
      select: { id: true },
    });

    return created.id;
  });

  const rows = await listHeldSaleCarts(ctx);
  return rows.find((h) => h.id === heldId)!;
}

export async function deleteHeldSaleCart(
  ctx: ApotekContext,
  id: string,
): Promise<void> {
  const existing = await prisma.heldSaleCart.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, "HELD_CART_NOT_FOUND", "Antrean tunda kasir tidak ditemukan.");
  }
  await prisma.heldSaleCart.delete({ where: { id } });
}
