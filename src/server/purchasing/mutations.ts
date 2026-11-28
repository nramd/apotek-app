import "server-only";
import {
  ContactType,
  LedgerReferenceType,
  PaymentMethod,
  Prisma,
  StockMutationType,
  TaxType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import {
  D,
  applyDiscount,
  purchaseLineTax,
  roundMoney,
  roundQty,
  toBaseQty,
} from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  PurchaseInvoiceInput,
  VoidPurchaseInput,
} from "@/lib/validation/purchasing";
import type { PurchaseInvoiceDetail } from "@/server/purchasing/dto";
import { getPurchaseInvoiceDetail } from "@/server/purchasing/queries";

function parseDateOnly(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export async function createPurchaseInvoice(
  ctx: ApotekContext,
  input: PurchaseInvoiceInput,
): Promise<PurchaseInvoiceDetail> {
  const invoiceId = await prisma.$transaction(async (tx) => {
    // 1. Validasi supplier, gudang, dan keunikan nomor faktur per supplier
    const [supplier, warehouse, existingInvoice] = await Promise.all([
      tx.contact.findFirst({
        where: {
          id: input.supplierId,
          apotekId: ctx.apotek.id,
          contactType: ContactType.SUPPLIER,
          deletedAt: null,
        },
        include: { supplierProfile: true },
      }),
      tx.warehouse.findFirst({
        where: {
          id: input.warehouseId,
          apotekId: ctx.apotek.id,
          isActive: true,
        },
        select: { id: true, name: true },
      }),
      tx.purchaseInvoice.findFirst({
        where: {
          apotekId: ctx.apotek.id,
          supplierId: input.supplierId,
          invoiceCode: input.invoiceCode,
        },
        select: { id: true },
      }),
    ]);

    if (!supplier) {
      throw new AppError(
        400,
        "INVALID_SUPPLIER",
        "Supplier tidak ditemukan atau bukan bertipe SUPPLIER.",
      );
    }

    if (!warehouse) {
      throw new AppError(
        400,
        "INVALID_WAREHOUSE",
        "Gudang penerima tidak valid atau tidak aktif.",
      );
    }

    if (existingInvoice) {
      throw new AppError(
        409,
        "INVOICE_DUPLICATE",
        `Faktur "${input.invoiceCode}" dari supplier "${supplier.name}" sudah pernah dicatat.`,
      );
    }

    // 2. Muat master produk, packagingUnits, dan master pajak dari DB (anti-manipulasi klien)
    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const taxIds = [
      ...new Set(
        input.items
          .map((i) => i.taxId)
          .filter((tid): tid is string => Boolean(tid)),
      ),
    ];

    const [products, taxes] = await Promise.all([
      tx.product.findMany({
        where: {
          apotekId: ctx.apotek.id,
          id: { in: productIds },
          deletedAt: null,
        },
        include: { packagingUnits: true },
      }),
      taxIds.length > 0
        ? tx.tax.findMany({
            where: {
              apotekId: ctx.apotek.id,
              id: { in: taxIds },
              deletedAt: null,
            },
          })
        : Promise.resolve([]),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const taxMap = new Map(taxes.map((t) => [t.id, t]));

    const invoiceDate = parseDateOnly(input.invoiceDate);
    const suppliedAt = parseDateOnly(input.suppliedAt);
    const paymentDayTerm =
      input.paymentMethod === PaymentMethod.KREDIT ? input.paymentDayTerm : 0;
    const paymentDueDate =
      input.paymentMethod === PaymentMethod.KREDIT
        ? input.paymentDueDate
          ? parseDateOnly(input.paymentDueDate)
          : addDays(invoiceDate, paymentDayTerm)
        : invoiceDate;

    type PreparedItem = {
      productId: string;
      packagingUnitId: string;
      basePackagingUnitId: string;
      qty: Prisma.Decimal;
      unitDividend: Prisma.Decimal;
      unitDivisor: Prisma.Decimal;
      baseQty: Prisma.Decimal;
      baseValue: Prisma.Decimal;
      cogsValue: Prisma.Decimal;
      discountType: "PERCENT" | "FIXED";
      discountPercentage: Prisma.Decimal;
      discountValue: Prisma.Decimal;
      taxId: string | null;
      taxPercentage: Prisma.Decimal;
      unitTaxValue: Prisma.Decimal;
      lineTaxValue: Prisma.Decimal;
      dppLine: Prisma.Decimal;
      subtotalValue: Prisma.Decimal;
      batchCode: string;
      expireDate: Date;
    };

    const preparedItems: PreparedItem[] = [];
    const taxBuckets = new Map<
      string,
      {
        taxId: string;
        label: string;
        percentage: Prisma.Decimal;
        accountPath: string | null;
        dppFromProduct: Prisma.Decimal;
        taxFromProduct: Prisma.Decimal;
      }
    >();

    let productTotalValue = D(0);

    for (const rawItem of input.items) {
      const product = productMap.get(rawItem.productId);
      if (!product) {
        throw new AppError(
          400,
          "INVALID_PRODUCT",
          "Produk tidak ditemukan di apotek ini.",
        );
      }

      const unit = product.packagingUnits.find(
        (u) => u.id === rawItem.packagingUnitId,
      );
      const baseUnit = product.packagingUnits.find((u) => u.isDefault);
      if (!unit || !baseUnit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan beli untuk produk "${product.name}" tidak valid.`,
        );
      }

      const qty = D(rawItem.qty);
      const baseQty = roundQty(toBaseQty(qty, unit));
      if (baseQty.lte(0)) {
        throw new AppError(
          400,
          "INVALID_QTY",
          `Kuantitas dasar untuk "${product.name}" harus lebih dari 0.`,
        );
      }

      const baseValue = roundMoney(D(rawItem.baseValue));
      const grossLine = roundMoney(baseValue.mul(qty));
      const lineDiscount = applyDiscount(grossLine, {
        type: rawItem.discountType,
        percentage: rawItem.discountPercentage,
        value: rawItem.discountValue,
      });
      const netLine = lineDiscount.net;
      const netUnitBuyPrice = netLine.div(qty);

      let taxId: string | null = null;
      let taxPercentage = D(0);
      let taxAccountPath: string | null = null;
      let taxLabel = "";

      if (input.taxType !== TaxType.NO_TAX && rawItem.taxId) {
        const tax = taxMap.get(rawItem.taxId);
        if (!tax) {
          throw new AppError(400, "INVALID_TAX", "Master pajak item tidak valid.");
        }
        taxId = tax.id;
        taxPercentage = tax.percentage;
        taxLabel = tax.label;
        taxAccountPath = tax.accountPathForPurchase ?? tax.accountPathForSales;
      }

      const taxCalc = purchaseLineTax(
        netUnitBuyPrice,
        qty,
        taxPercentage,
        input.taxType,
      );

      const subtotalValue =
        input.taxType === TaxType.TAX_EXCLUDED
          ? roundMoney(taxCalc.dpp.add(taxCalc.lineTaxValue))
          : roundMoney(netLine);

      const cogsPool = input.enablePkpCalculation ? taxCalc.dpp : subtotalValue;
      const cogsValue = roundQty(cogsPool.div(baseQty));

      productTotalValue = roundMoney(productTotalValue.add(subtotalValue));

      if (taxId && taxPercentage.gt(0)) {
        const bucket = taxBuckets.get(taxId) ?? {
          taxId,
          label: taxLabel,
          percentage: taxPercentage,
          accountPath: taxAccountPath,
          dppFromProduct: D(0),
          taxFromProduct: D(0),
        };
        bucket.dppFromProduct = roundQty(bucket.dppFromProduct.add(taxCalc.dpp));
        bucket.taxFromProduct = roundQty(
          bucket.taxFromProduct.add(taxCalc.lineTaxValue),
        );
        taxBuckets.set(taxId, bucket);
      }

      preparedItems.push({
        productId: product.id,
        packagingUnitId: unit.id,
        basePackagingUnitId: baseUnit.id,
        qty: roundQty(qty),
        unitDividend: unit.dividend,
        unitDivisor: unit.divisor,
        baseQty,
        baseValue,
        cogsValue,
        discountType: rawItem.discountType,
        discountPercentage:
          rawItem.discountType === "PERCENT"
            ? D(rawItem.discountPercentage)
            : D(0),
        discountValue: lineDiscount.discount,
        taxId,
        taxPercentage,
        unitTaxValue: taxCalc.unitTaxValue,
        lineTaxValue: taxCalc.lineTaxValue,
        dppLine: taxCalc.dpp,
        subtotalValue,
        batchCode: rawItem.batchCode,
        expireDate: parseDateOnly(rawItem.expireDate),
      });
    }

    // 3. Kalkulasi total header faktur & proporsi pajak setelah diskon header
    const headerDisc = applyDiscount(productTotalValue, {
      type: input.discountType,
      percentage: input.discountPercentage,
      value: input.discountValue,
    });

    const additionalCostValue = roundMoney(D(input.additionalCostValue));
    const cashbackValue = roundMoney(D(input.cashbackValue));
    const grandTotal = roundMoney(
      headerDisc.net.add(additionalCostValue).sub(cashbackValue),
    );

    if (grandTotal.lt(0)) {
      throw new AppError(
        400,
        "INVALID_GRAND_TOTAL",
        "Grand total faktur tidak boleh bernilai negatif.",
      );
    }

    const headerRatio = productTotalValue.gt(0)
      ? headerDisc.net.div(productTotalValue)
      : D(1);

    const preparedTaxes = [...taxBuckets.values()].map((b) => ({
      taxId: b.taxId,
      label: b.label,
      percentage: b.percentage,
      accountPath: b.accountPath,
      dppValueFromProduct: b.dppFromProduct,
      taxValueFromProduct: b.taxFromProduct,
      dppValue: roundQty(b.dppFromProduct.mul(headerRatio)),
      taxValue: roundQty(b.taxFromProduct.mul(headerRatio)),
    }));

    // 4. Simpan faktur, item, lot stok, mutasi, riwayat harga beli, & jurnal double-entry
    const invoice = await tx.purchaseInvoice.create({
      data: {
        apotekId: ctx.apotek.id,
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        sessionId: ctx.cashierSession?.id ?? null,
        invoiceCode: input.invoiceCode,
        extInvoiceCode: input.extInvoiceCode ?? null,
        poCode: input.poCode ?? null,
        invoiceDate,
        suppliedAt,
        paymentMethod: input.paymentMethod,
        paymentDayTerm,
        paymentDueDate,
        taxType: input.taxType,
        enablePkpCalculation: input.enablePkpCalculation,
        discountType: input.discountType,
        discountPercentage:
          input.discountType === "PERCENT"
            ? D(input.discountPercentage)
            : D(0),
        discountValue: headerDisc.discount,
        additionalCostValue,
        cashbackValue,
        productTotalValue,
        grandTotal,
        notes: input.notes ?? null,
        invoiceImagesSrc: [],
        createdByUserId: ctx.userId,
        taxes: {
          create: preparedTaxes,
        },
      },
      select: { id: true },
    });

    for (const item of preparedItems) {
      const createdItem = await tx.purchaseInvoiceItem.create({
        data: {
          purchaseInvoiceId: invoice.id,
          productId: item.productId,
          packagingUnitId: item.packagingUnitId,
          basePackagingUnitId: item.basePackagingUnitId,
          qty: item.qty,
          unitDividend: item.unitDividend,
          unitDivisor: item.unitDivisor,
          baseQty: item.baseQty,
          baseValue: item.baseValue,
          cogsValue: item.cogsValue,
          discountType: item.discountType,
          discountPercentage: item.discountPercentage,
          discountValue: item.discountValue,
          taxId: item.taxId,
          taxPercentage: item.taxPercentage,
          unitTaxValue: item.unitTaxValue,
          lineTaxValue: item.lineTaxValue,
          subtotalValue: item.subtotalValue,
          batchCode: item.batchCode,
          expireDate: item.expireDate,
        },
        select: { id: true },
      });

      const createdLot = await tx.stockLot.create({
        data: {
          apotekId: ctx.apotek.id,
          productId: item.productId,
          warehouseId: warehouse.id,
          supplierId: supplier.id,
          ownerId: "-",
          purchaseInvoiceItemId: createdItem.id,
          batchCode: item.batchCode,
          expireDate: item.expireDate,
          unitCost: item.cogsValue,
          qtyInitial: item.baseQty,
          qtyRemaining: item.baseQty,
          suppliedAt,
        },
        select: { id: true },
      });

      await tx.stockMutation.create({
        data: {
          apotekId: ctx.apotek.id,
          productId: item.productId,
          warehouseId: warehouse.id,
          stockLotId: createdLot.id,
          mutationType: StockMutationType.PURCHASE_IN,
          qtyDelta: item.baseQty,
          unitCost: item.cogsValue,
          purchaseInvoiceId: invoice.id,
          notes: `Penerimaan Faktur ${input.invoiceCode} (${supplier.name})`,
        },
      });

      const unitBuyRounded = roundMoney(item.cogsValue);
      await tx.priceBuyHistory.create({
        data: {
          productId: item.productId,
          supplierId: supplier.id,
          value: unitBuyRounded,
          suppliedAt,
        },
      });

      await tx.product.update({
        where: { id: item.productId },
        data: { priceBuyRef: unitBuyRounded },
      });
    }

    // 5. Posting jurnal double-entry seimbang
    const totalTaxCredit = input.enablePkpCalculation
      ? Prisma.Decimal.min(
          grandTotal,
          roundMoney(
            preparedTaxes.reduce((acc, t) => acc.add(t.taxValue), D(0)),
          ),
        )
      : D(0);

    const inventoryDebit = roundMoney(grandTotal.sub(totalTaxCredit));
    const creditAccountPath =
      input.paymentMethod === PaymentMethod.KREDIT
        ? `liability/payableAccount/suppliers/${supplier.id}`
        : input.paymentMethod === PaymentMethod.TUNAI
          ? "asset/cash/pettycash"
          : `asset/bank/${input.paymentMethod.toLowerCase()}`;

    const ledgerRows: Prisma.LedgerEntryCreateManyInput[] = [];
    if (inventoryDebit.gt(0)) {
      ledgerRows.push({
        apotekId: ctx.apotek.id,
        referenceType: LedgerReferenceType.PURCHASE_INVOICE,
        purchaseInvoiceId: invoice.id,
        accountPath: `asset/inventory/warehouse/${warehouse.id}`,
        debit: inventoryDebit,
        credit: D(0),
        notes: `Persediaan masuk Faktur ${input.invoiceCode}`,
        userCreatedAt: suppliedAt,
      });
    }
    if (totalTaxCredit.gt(0)) {
      ledgerRows.push({
        apotekId: ctx.apotek.id,
        referenceType: LedgerReferenceType.PURCHASE_INVOICE,
        purchaseInvoiceId: invoice.id,
        accountPath: "asset/tax-receivable/ppn-masukan",
        debit: totalTaxCredit,
        credit: D(0),
        notes: `PPN Masukan Faktur ${input.invoiceCode}`,
        userCreatedAt: suppliedAt,
      });
    }
    if (grandTotal.gt(0)) {
      ledgerRows.push({
        apotekId: ctx.apotek.id,
        referenceType: LedgerReferenceType.PURCHASE_INVOICE,
        purchaseInvoiceId: invoice.id,
        accountPath: creditAccountPath,
        debit: D(0),
        credit: grandTotal,
        notes: `Pembelian ${input.paymentMethod} - ${supplier.name}`,
        userCreatedAt: suppliedAt,
      });
    }

    if (ledgerRows.length > 0) {
      await tx.ledgerEntry.createMany({ data: ledgerRows });
    }

    return invoice.id;
  });

  return getPurchaseInvoiceDetail(ctx, invoiceId);
}

export async function voidPurchaseInvoice(
  ctx: ApotekContext,
  id: string,
  input: VoidPurchaseInput,
): Promise<PurchaseInvoiceDetail> {
  await prisma.$transaction(async (tx) => {
    const lockedInvoices = await tx.$queryRaw<
      { id: string; isVoided: boolean; invoiceCode: string }[]
    >`
      SELECT "id", "isVoided", "invoiceCode"
      FROM "PurchaseInvoice"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const invoice = lockedInvoices[0];
    if (!invoice) {
      throw new AppError(
        404,
        "PURCHASE_NOT_FOUND",
        "Faktur pembelian tidak ditemukan.",
      );
    }

    if (invoice.isVoided) {
      throw new AppError(
        409,
        "ALREADY_VOIDED",
        "Faktur pembelian ini sudah dibatalkan sebelumnya.",
      );
    }

    // Kunci seluruh StockLot milik item faktur ini
    const lockedLots = await tx.$queryRaw<
      {
        id: string;
        productId: string;
        warehouseId: string;
        unitCost: Prisma.Decimal;
        qtyInitial: Prisma.Decimal;
        qtyRemaining: Prisma.Decimal;
      }[]
    >`
      SELECT sl."id", sl."productId", sl."warehouseId", sl."unitCost", sl."qtyInitial", sl."qtyRemaining"
      FROM "StockLot" sl
      INNER JOIN "PurchaseInvoiceItem" pii ON pii."id" = sl."purchaseInvoiceItemId"
      WHERE pii."purchaseInvoiceId" = ${id} AND sl."apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    for (const lot of lockedLots) {
      if (!D(lot.qtyRemaining).eq(D(lot.qtyInitial))) {
        throw new AppError(
          409,
          "STOCK_LOT_ALREADY_USED",
          "Faktur tidak dapat dibatalkan karena sebagian stok dari batch faktur ini sudah terjual atau bermutasi.",
        );
      }
    }

    for (const lot of lockedLots) {
      await tx.stockLot.update({
        where: { id: lot.id },
        data: { qtyRemaining: D(0) },
      });

      await tx.stockMutation.create({
        data: {
          apotekId: ctx.apotek.id,
          productId: lot.productId,
          warehouseId: lot.warehouseId,
          stockLotId: lot.id,
          mutationType: StockMutationType.PURCHASE_RETURN_OUT,
          qtyDelta: D(lot.qtyInitial).neg(),
          unitCost: lot.unitCost,
          purchaseInvoiceId: id,
          notes: `Void Faktur ${invoice.invoiceCode}: ${input.voidedNotes}`,
        },
      });
    }

    const originalLedgers = await tx.ledgerEntry.findMany({
      where: {
        apotekId: ctx.apotek.id,
        purchaseInvoiceId: id,
      },
    });

    if (originalLedgers.length > 0) {
      const now = new Date();
      await tx.ledgerEntry.createMany({
        data: originalLedgers.map((entry) => ({
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.PURCHASE_INVOICE,
          purchaseInvoiceId: id,
          accountPath: entry.accountPath,
          debit: entry.credit,
          credit: entry.debit,
          ownerId: entry.ownerId,
          notes: `Pembalik Void Faktur ${invoice.invoiceCode}: ${input.voidedNotes}`,
          userCreatedAt: now,
        })),
      });
    }

    await tx.purchaseInvoice.update({
      where: { id },
      data: {
        isVoided: true,
        voidedByUserId: ctx.userId,
        voidedAt: new Date(),
        voidedNotes: input.voidedNotes,
      },
    });
  });

  return getPurchaseInvoiceDetail(ctx, id);
}
