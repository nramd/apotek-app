import "server-only";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { LostSaleInput } from "@/lib/validation/selling";
import type { LostSaleDto } from "@/server/selling/dto";
import { nextSequence } from "@/server/sequence";

export async function listLostSales(ctx: ApotekContext): Promise<{
  items: LostSaleDto[];
  summary: { totalCases: number; totalPotentialValue: string };
}> {
  const rows = await prisma.lostSale.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { occurredAt: "desc" },
    take: 100,
    include: { customer: { select: { name: true } } },
  });

  const totalPotential = rows.reduce(
    (acc, r) => roundMoney(acc.add(D(r.estimatedPotentialValue))),
    D(0),
  );

  return {
    items: rows.map((r) => ({
      id: r.id,
      code: r.code,
      productId: r.productId,
      productName: r.productName,
      packagingLabel: r.packagingLabel,
      requestedQty: r.requestedQty.toFixed(4),
      estimatedUnitPrice: r.estimatedUnitPrice.toFixed(2),
      estimatedPotentialValue: r.estimatedPotentialValue.toFixed(2),
      reason: r.reason,
      customerId: r.customerId,
      customerName: r.customer?.name ?? null,
      notes: r.notes,
      occurredAt: r.occurredAt.toISOString(),
    })),
    summary: {
      totalCases: rows.length,
      totalPotentialValue: totalPotential.toFixed(2),
    },
  };
}

export async function createLostSale(
  ctx: ApotekContext,
  input: LostSaleInput,
): Promise<LostSaleDto> {
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const yymmdd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  })
    .format(occurredAt)
    .replace(/-/g, "")
    .slice(2);

  const lostSaleId = await prisma.$transaction(async (tx) => {
    let productName = input.productName;
    let estimatedUnitPrice = roundMoney(D(input.estimatedUnitPrice));

    if (input.productId) {
      const prod = await tx.product.findFirst({
        where: { id: input.productId, apotekId: ctx.apotek.id, deletedAt: null },
        include: {
          priceSellTiers: { orderBy: { createdAt: "asc" }, take: 1 },
        },
      });
      if (!prod) {
        throw new AppError(400, "INVALID_PRODUCT", "Produk tidak ditemukan.");
      }
      if (!productName.trim()) productName = prod.name;
      if (estimatedUnitPrice.eq(0) && prod.priceSellTiers[0]) {
        estimatedUnitPrice = roundMoney(D(prod.priceSellTiers[0].value));
      }
    }

    const requestedQty = roundQty(D(input.requestedQty));
    const estimatedPotentialValue = roundMoney(
      requestedQty.mul(estimatedUnitPrice),
    );

    const seq = await nextSequence(tx, ctx.apotek.id, `TLS-${yymmdd}`);
    const code = `TLS-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const created = await tx.lostSale.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        productId: input.productId ?? null,
        productName,
        packagingLabel: input.packagingLabel ?? null,
        requestedQty,
        estimatedUnitPrice,
        estimatedPotentialValue,
        reason: input.reason,
        customerId: input.customerId ?? null,
        notes: input.notes ?? null,
        occurredAt,
        createdByUserId: ctx.userId,
      },
      select: { id: true },
    });

    return created.id;
  });

  const { items } = await listLostSales(ctx);
  return items.find((i) => i.id === lostSaleId)!;
}
