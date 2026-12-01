import "server-only";
import { randomInt } from "node:crypto";
import {
  CashTransactionCategory,
  CashTransactionType,
  ContactType,
  DiscountType,
  DrugClassification,
  LedgerReferenceType,
  PaymentChannelId,
  PrescriptionHandlingStatus,
  Prisma,
  ReturnSettlementType,
  StockMutationType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import {
  D,
  pricePerBaseUnit,
  roundMoney,
  roundQty,
  splitTaxIncluded,
  toBaseQty,
} from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import type { SaleInvoiceInput, VoidSaleInput } from "@/lib/validation/selling";
import { resolveCashAccountForChannel } from "@/server/finance/accounts";
import { recordCashMovement } from "@/server/finance/cashbook";
import { allocateFefoLots } from "@/server/selling/fefo";
import type { SaleInvoiceDetail } from "@/server/selling/dto";
import { getSaleInvoiceDetail } from "@/server/selling/queries";
import { nextSequence } from "@/server/sequence";

const SIPNAP_CLASSIFICATIONS = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

export async function createSaleInvoice(
  ctx: ApotekContext,
  input: SaleInvoiceInput,
): Promise<SaleInvoiceDetail> {
  const now = new Date();
  const todayWibStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(now);
  const yymmdd = todayWibStr.replace(/-/g, "").slice(2);

  const invoiceId = await prisma.$transaction(async (tx) => {
    // 1. Validasi sesi kasir aktif & gudang
    const targetSessionId = input.sessionId ?? ctx.cashierSession?.id ?? null;
    if (!targetSessionId) {
      throw new AppError(
        409,
        "SESSION_CLOSED",
        "Tidak ada sesi kasir yang aktif. Buka sesi kasir terlebih dahulu.",
      );
    }

    const session = await tx.cashierSession.findFirst({
      where: {
        id: targetSessionId,
        apotekId: ctx.apotek.id,
      },
      select: { id: true, code: true, isClosed: true },
    });

    if (!session) {
      throw new AppError(400, "INVALID_SESSION", "Sesi kasir tidak valid.");
    }

    if (session.isClosed && !input.ignoreClosedSessionId) {
      throw new AppError(
        409,
        "SESSION_CLOSED",
        `Sesi kasir "${session.code}" sudah ditutup.`,
      );
    }

    const warehouseId = input.warehouseId ?? ctx.warehouse.id;
    const warehouse = await tx.warehouse.findFirst({
      where: {
        id: warehouseId,
        apotekId: ctx.apotek.id,
        isActive: true,
      },
      select: { id: true, name: true },
    });
    if (!warehouse) {
      throw new AppError(400, "INVALID_WAREHOUSE", "Gudang tidak valid.");
    }

    // 2. Muat & kunci resep jika ada prescriptionIds (anti-double-redeem)
    const uniqueRxIds = [...new Set(input.prescriptionIds)];
    type LoadedPrescription = Prisma.PrescriptionGetPayload<{
      include: {
        customer: { include: { customerProfile: true } };
        physician: { include: { physicianProfile: true } };
        items: {
          include: {
            product: true;
            packagingUnit: true;
          };
        };
        concoctions: {
          include: {
            components: {
              include: {
                product: true;
                packagingUnit: true;
              };
            };
          };
        };
      };
    }>;

    let loadedPrescriptions: LoadedPrescription[] = [];
    if (uniqueRxIds.length > 0) {
      const lockedRx = await tx.$queryRaw<
        { id: string; handlingStatus: PrescriptionHandlingStatus; prescriptionCode: string }[]
      >`
        SELECT "id", "handlingStatus", "prescriptionCode"
        FROM "Prescription"
        WHERE "id" IN (${Prisma.join(uniqueRxIds)}) AND "apotekId" = ${ctx.apotek.id}
        FOR UPDATE
      `;

      if (lockedRx.length !== uniqueRxIds.length) {
        throw new AppError(
          404,
          "PRESCRIPTION_NOT_FOUND",
          "Satu atau lebih resep tidak ditemukan.",
        );
      }

      const closedRx = lockedRx.find(
        (r) => r.handlingStatus !== PrescriptionHandlingStatus.OPEN,
      );
      if (closedRx) {
        throw new AppError(
          409,
          "PRESCRIPTION_ALREADY_REDEEMED",
          `Resep "${closedRx.prescriptionCode}" sudah ditebus atau dibatalkan (${closedRx.handlingStatus}).`,
        );
      }

      loadedPrescriptions = await tx.prescription.findMany({
        where: { id: { in: uniqueRxIds }, apotekId: ctx.apotek.id },
        include: {
          customer: { include: { customerProfile: true } },
          physician: { include: { physicianProfile: true } },
          items: { include: { product: true, packagingUnit: true } },
          concoctions: {
            include: {
              components: { include: { product: true, packagingUnit: true } },
            },
          },
        },
      });
    }

    const effectiveCustomerId =
      input.customerId ?? loadedPrescriptions[0]?.customerId ?? null;
    const effectivePhysicianId =
      input.physicianId ?? loadedPrescriptions[0]?.physicianId ?? null;

    // Muat pelanggan & dokter jika dikirim / diwarisi dari resep
    const [customer, physician] = await Promise.all([
      effectiveCustomerId
        ? tx.contact.findFirst({
            where: {
              id: effectiveCustomerId,
              apotekId: ctx.apotek.id,
              contactType: ContactType.CUSTOMER,
              deletedAt: null,
            },
            include: { customerProfile: true },
          })
        : Promise.resolve(null),
      effectivePhysicianId
        ? tx.contact.findFirst({
            where: {
              id: effectivePhysicianId,
              apotekId: ctx.apotek.id,
              contactType: ContactType.PHYSICIAN,
              deletedAt: null,
            },
            include: { physicianProfile: true },
          })
        : Promise.resolve(null),
    ]);

    if (effectiveCustomerId && !customer) {
      throw new AppError(400, "INVALID_CUSTOMER", "Data pasien tidak ditemukan.");
    }
    if (effectivePhysicianId && !physician) {
      throw new AppError(400, "INVALID_PHYSICIAN", "Data dokter tidak ditemukan.");
    }

    // 3. Muat seluruh produk keranjang bebas dari DB
    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products =
      productIds.length > 0
        ? await tx.product.findMany({
            where: {
              apotekId: ctx.apotek.id,
              id: { in: productIds },
              deletedAt: null,
            },
            include: {
              packagingUnits: true,
              priceSellTiers: true,
              tax: true,
            },
          })
        : [];
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Validasi SIPNAP Narkotika / Psikotropika (item bebas + item/racikan resep)
    let requiresSipnap = false;
    for (const item of input.items) {
      const prod = productMap.get(item.productId);
      if (!prod) {
        throw new AppError(400, "INVALID_PRODUCT", "Produk tidak ditemukan.");
      }
      if (!prod.allowedToSell) {
        throw new AppError(
          409,
          "PRODUCT_NOT_FOR_SALE",
          `Produk "${prod.name}" sedang dinonaktifkan untuk penjualan.`,
        );
      }
      if (SIPNAP_CLASSIFICATIONS.has(prod.drugClassification)) {
        requiresSipnap = true;
      }
    }

    for (const rx of loadedPrescriptions) {
      for (const rxItem of rx.items) {
        if (SIPNAP_CLASSIFICATIONS.has(rxItem.product.drugClassification)) {
          requiresSipnap = true;
        }
      }
      for (const conc of rx.concoctions) {
        for (const comp of conc.components) {
          if (SIPNAP_CLASSIFICATIONS.has(comp.product.drugClassification)) {
            requiresSipnap = true;
          }
        }
      }
    }

    if (requiresSipnap) {
      const customerValid = Boolean(
        customer?.name?.trim() && customer?.address?.trim(),
      );
      const physicianValid = Boolean(
        physician?.name?.trim() &&
          physician?.address?.trim() &&
          physician?.physicianProfile?.sip?.trim(),
      );

      if (!customerValid || !physicianValid) {
        throw new AppError(
          400,
          "SIPNAP_INCOMPLETE",
          "Penjualan Narkotika / Psikotropika wajib menyertakan Pasien (nama & alamat) dan Dokter (nama, alamat, & No. SIP lengkap) untuk pelaporan SIPNAP.",
        );
      }
    }

    // 4. Hitung harga jual & diskon di sisi server, siapkan item keranjang
    const membershipCode = customer?.customerProfile?.membershipCode ?? null;
    type PreparedSaleItem = {
      productId: string;
      productName: string;
      packagingUnitId: string;
      priceSellTierId: string | null;
      qty: Prisma.Decimal;
      baseQty: Prisma.Decimal;
      priceSell: Prisma.Decimal;
      priceSellPerPackage: Prisma.Decimal;
      priceDiscount: Prisma.Decimal;
      priceDiscountPerPackage: Prisma.Decimal;
      subtotalDiscount: Prisma.Decimal;
      subtotal: Prisma.Decimal;
      taxId: string | null;
      taxPercentage: Prisma.Decimal | null;
      taxValue: Prisma.Decimal | null;
      notes: string | null;
    };

    const preparedItems: PreparedSaleItem[] = [];
    let itemsSubtotalSum = D(0);

    for (const rawItem of input.items) {
      const product = productMap.get(rawItem.productId)!;
      const unit = product.packagingUnits.find(
        (u) => u.id === rawItem.packagingUnitId,
      );
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan jual untuk "${product.name}" tidak valid.`,
        );
      }

      const qty = roundQty(D(rawItem.qty));
      const baseQty = roundQty(toBaseQty(qty, unit));
      if (baseQty.lte(0)) {
        throw new AppError(
          400,
          "INVALID_QTY",
          `Kuantitas dasar untuk "${product.name}" harus lebih dari 0.`,
        );
      }

      const resolved = resolveSellTierPrice({
        priceSellType: product.priceSellType,
        manualPricePerPackage: rawItem.manualPricePerPackage,
        unit,
        allUnits: product.packagingUnits,
        tiers: product.priceSellTiers,
        qty,
        membershipCode,
      });

      const grossLine = roundMoney(resolved.priceSellPerPackage.mul(qty));
      const discPerPkg = roundMoney(D(rawItem.discountPerPackage));
      const subtotalDiscount = Prisma.Decimal.min(
        grossLine,
        roundMoney(discPerPkg.mul(qty)),
      );
      const priceDiscountBase = roundMoney(
        pricePerBaseUnit(discPerPkg, unit),
      );
      const subtotal = roundMoney(grossLine.sub(subtotalDiscount));

      let taxId: string | null = null;
      let taxPercentage: Prisma.Decimal | null = null;
      let taxValue: Prisma.Decimal | null = null;

      if (product.tax && !product.tax.deletedAt && product.tax.percentage.gt(0)) {
        taxId = product.tax.id;
        taxPercentage = product.tax.percentage;
        taxValue = splitTaxIncluded(subtotal, product.tax.percentage).tax;
      }

      itemsSubtotalSum = roundMoney(itemsSubtotalSum.add(subtotal));
      preparedItems.push({
        productId: product.id,
        productName: product.name,
        packagingUnitId: unit.id,
        priceSellTierId: resolved.tierId,
        qty,
        baseQty,
        priceSell: resolved.priceSellBase,
        priceSellPerPackage: resolved.priceSellPerPackage,
        priceDiscount: priceDiscountBase,
        priceDiscountPerPackage: discPerPkg,
        subtotalDiscount,
        subtotal,
        taxId,
        taxPercentage,
        taxValue,
        notes: rawItem.notes ?? null,
      });
    }

    // 5. Hitung Grand Total & Validasi Split Payment (abaikan slot amount <= 0)
    const rxTotalSum = loadedPrescriptions.reduce(
      (acc, rx) => roundMoney(acc.add(D(rx.grandTotal))),
      D(0),
    );
    const grossOrderSubtotal = roundMoney(itemsSubtotalSum.add(rxTotalSum));
    const priceDiscount =
      input.discountType === DiscountType.PERCENT
        ? Prisma.Decimal.min(
            grossOrderSubtotal,
            roundMoney(grossOrderSubtotal.mul(D(input.discountPercentage)).div(100)),
          )
        : roundMoney(D(input.priceDiscount));
    const priceDiscountPoint = roundMoney(D(input.priceDiscountPoint));
    const additionalCost = roundMoney(D(input.additionalCost));
    const roundingCost = roundMoney(D(input.roundingCost));
    const priceShipping = roundMoney(D(input.priceShipping));
    const priceEmbalase = roundMoney(D(input.priceEmbalase));
    const priceService = roundMoney(D(input.priceService));

    const grandTotal = roundMoney(
      grossOrderSubtotal
        .sub(priceDiscount)
        .sub(priceDiscountPoint)
        .add(additionalCost)
        .add(roundingCost)
        .add(priceShipping)
        .add(priceEmbalase)
        .add(priceService),
    );

    if (grandTotal.lt(0)) {
      throw new AppError(
        400,
        "INVALID_GRAND_TOTAL",
        "Grand total penjualan tidak boleh bernilai negatif.",
      );
    }

    const activePayments = input.payments
      .map((p) => ({
        ...p,
        amountDec: roundMoney(D(p.amount)),
      }))
      .filter((p) => p.amountDec.gt(0));

    if (activePayments.length === 0) {
      throw new AppError(
        400,
        "NO_PAYMENT",
        "Minimal satu metode pembayaran bernilai > 0 wajib diisi.",
      );
    }

    const totalPayment = activePayments.reduce(
      (acc, p) => roundMoney(acc.add(p.amountDec)),
      D(0),
    );

    if (totalPayment.lt(grandTotal)) {
      throw new AppError(
        400,
        "INSUFFICIENT_PAYMENT",
        `Total pembayaran (${totalPayment.toFixed(2)}) kurang dari total tagihan (${grandTotal.toFixed(2)}).`,
      );
    }

    const overpayment = roundMoney(totalPayment.sub(grandTotal));
    const totalCash = activePayments
      .filter((p) => p.channelId === PaymentChannelId.PETTYCASH)
      .reduce((acc, p) => roundMoney(acc.add(p.amountDec)), D(0));

    if (overpayment.gt(totalCash)) {
      throw new AppError(
        400,
        "NON_CASH_OVERPAYMENT",
        "Pembayaran non-tunai tidak boleh melebihi total tagihan (kembalian hanya berasal dari uang tunai).",
      );
    }

    const creditTotal = activePayments
      .filter((p) => p.channelId === PaymentChannelId.CREDIT)
      .reduce((acc, p) => roundMoney(acc.add(p.amountDec)), D(0));

    if (creditTotal.gt(0)) {
      if (!customer || !customer.customerProfile) {
        throw new AppError(
          400,
          "CREDIT_REQUIRES_CUSTOMER",
          "Pembayaran metode Kredit wajib memilih data Pasien / Pelanggan.",
        );
      }

      const limit = D(customer.customerProfile.totalReceivableLimit);
      const [existingCreditAgg, paidArAgg, returnArAgg] = await Promise.all([
        tx.salePayment.aggregate({
          where: {
            channelId: PaymentChannelId.CREDIT,
            saleInvoice: {
              apotekId: ctx.apotek.id,
              customerId: customer.id,
              isVoided: false,
            },
          },
          _sum: { amount: true },
        }),
        tx.receivablePayment.aggregate({
          where: {
            apotekId: ctx.apotek.id,
            customerId: customer.id,
            saleInvoice: { isVoided: false },
          },
          _sum: { amount: true },
        }),
        tx.saleReturn.aggregate({
          where: {
            apotekId: ctx.apotek.id,
            customerId: customer.id,
            settlementType: ReturnSettlementType.CREDIT_NOTE,
            saleInvoice: { isVoided: false },
          },
          _sum: { totalRefund: true },
        }),
      ]);
      const outstandingCredit = Prisma.Decimal.max(
        D(0),
        D(existingCreditAgg._sum.amount ?? 0)
          .sub(D(paidArAgg._sum.amount ?? 0))
          .sub(D(returnArAgg._sum.totalRefund ?? 0)),
      );
      if (outstandingCredit.add(creditTotal).gt(limit)) {
        throw new AppError(
          409,
          "RECEIVABLE_LIMIT_EXCEEDED",
          `Limit piutang pasien "${customer.name}" (${limit.toFixed(2)}) terlampaui.`,
        );
      }
    }

    // 6. Generate nomor struk atomik (SIN-YYMMDD-NNN) & PIN akses
    const seq = await nextSequence(tx, ctx.apotek.id, `SIN-${yymmdd}`);
    const sysInvoiceCode = `SIN-${yymmdd}-${String(seq).padStart(3, "0")}`;
    const accessCode = String(randomInt(1000, 10000));

    const invoice = await tx.saleInvoice.create({
      data: {
        apotekId: ctx.apotek.id,
        warehouseId: warehouse.id,
        sessionId: session.id,
        sysInvoiceCode,
        accessCode,
        extInvoiceCode: input.extInvoiceCode ?? null,
        customerId: customer?.id ?? null,
        physicianId: physician?.id ?? null,
        priceDiscount,
        priceDiscountPoint,
        additionalCost,
        roundingCost,
        priceShipping,
        priceEmbalase,
        priceService,
        grandTotal,
        totalPayment,
        changeAmount: overpayment,
        enablePkpCalculation: input.enablePkpCalculation,
        ignoreMinimumEdWarning: input.ignoreMinimumEdWarning,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        userCreatedAt: now,
        payments: {
          create: activePayments.map((p) => ({
            channelId: p.channelId,
            label: p.label,
            amount: p.amountDec,
            paymentDueDate: p.paymentDueDate
              ? new Date(`${p.paymentDueDate}T00:00:00.000Z`)
              : null,
            qrisRef: p.qrisRef ?? null,
          })),
        },
      },
      select: { id: true },
    });

    // 7. Alokasi FEFO (SELECT ... FOR UPDATE) per item & simpan SaleItem
    let totalCogs = D(0);

    for (const item of preparedItems) {
      const fefo = await allocateFefoLots(tx, {
        apotekId: ctx.apotek.id,
        productId: item.productId,
        productName: item.productName,
        warehouseId: warehouse.id,
        baseQty: item.baseQty,
        mutationType: StockMutationType.SALE_OUT,
        saleInvoiceId: invoice.id,
        priceSell: item.priceSell,
        priceDiscount: item.priceDiscount,
        todayWibStr,
        ignoreMinimumEdWarning: input.ignoreMinimumEdWarning,
        notesPrefix: `Penjualan ${sysInvoiceCode} dari ${warehouse.name}`,
      });

      totalCogs = roundQty(totalCogs.add(fefo.cogsTotal));

      await tx.saleItem.create({
        data: {
          saleInvoiceId: invoice.id,
          productId: item.productId,
          packagingUnitId: item.packagingUnitId,
          priceSellTierId: item.priceSellTierId,
          qty: item.qty,
          baseQty: item.baseQty,
          priceSell: item.priceSell,
          priceSellPerPackage: item.priceSellPerPackage,
          priceDiscount: item.priceDiscount,
          priceDiscountPerPackage: item.priceDiscountPerPackage,
          subtotalDiscount: item.subtotalDiscount,
          subtotal: item.subtotal,
          cogsTotal: fefo.cogsTotal,
          taxId: item.taxId,
          taxPercentage: item.taxPercentage,
          taxValue: item.taxValue,
          notes: item.notes,
        },
      });
    }

    // 7b. Ekspansi & alokasi FEFO (PRESCRIPTION_OUT) untuk setiap Resep yang ditebus
    for (const rx of loadedPrescriptions) {
      for (const rxItem of rx.items) {
        const baseQty = roundQty(toBaseQty(rxItem.qty, rxItem.packagingUnit));
        const fefo = await allocateFefoLots(tx, {
          apotekId: ctx.apotek.id,
          productId: rxItem.productId,
          productName: rxItem.product.name,
          warehouseId: warehouse.id,
          baseQty,
          mutationType: StockMutationType.PRESCRIPTION_OUT,
          saleInvoiceId: invoice.id,
          prescriptionId: rx.id,
          priceSell: rxItem.priceSell,
          todayWibStr,
          ignoreMinimumEdWarning: input.ignoreMinimumEdWarning,
          notesPrefix: `Penebusan Resep ${rx.prescriptionCode} (${sysInvoiceCode})`,
        });

        totalCogs = roundQty(totalCogs.add(fefo.cogsTotal));

        await tx.saleItem.create({
          data: {
            saleInvoiceId: invoice.id,
            productId: rxItem.productId,
            packagingUnitId: rxItem.packagingUnitId,
            prescriptionId: rx.id,
            qty: rxItem.qty,
            baseQty,
            priceSell: rxItem.priceSell,
            priceSellPerPackage: rxItem.priceSellPerPackage,
            subtotal: rxItem.subtotal,
            cogsTotal: fefo.cogsTotal,
            notes: rxItem.notes,
          },
        });
      }

      for (const conc of rx.concoctions) {
        for (const comp of conc.components) {
          const baseQty = roundQty(toBaseQty(comp.qty, comp.packagingUnit));
          const fefo = await allocateFefoLots(tx, {
            apotekId: ctx.apotek.id,
            productId: comp.productId,
            productName: comp.product.name,
            warehouseId: warehouse.id,
            baseQty,
            mutationType: StockMutationType.PRESCRIPTION_OUT,
            saleInvoiceId: invoice.id,
            prescriptionId: rx.id,
            priceSell: comp.priceSell,
            todayWibStr,
            ignoreMinimumEdWarning: input.ignoreMinimumEdWarning,
            notesPrefix: `Racikan "${conc.name}" Resep ${rx.prescriptionCode} (${sysInvoiceCode})`,
          });

          totalCogs = roundQty(totalCogs.add(fefo.cogsTotal));

          await tx.saleItem.create({
            data: {
              saleInvoiceId: invoice.id,
              productId: comp.productId,
              packagingUnitId: comp.packagingUnitId,
              prescriptionId: rx.id,
              prescriptionConcoctionId: conc.id,
              qty: comp.qty,
              baseQty,
              priceSell: comp.priceSell,
              priceSellPerPackage: comp.priceSellPerPackage,
              subtotal: comp.subtotal,
              cogsTotal: fefo.cogsTotal,
              notes: comp.notes ?? `Bahan racikan ${conc.name}`,
            },
          });
        }
      }

      await tx.prescription.update({
        where: { id: rx.id },
        data: { handlingStatus: PrescriptionHandlingStatus.CLOSED },
      });
    }

    // 8. Posting Jurnal Akuntansi Double-Entry (Kas/Bank/Piutang vs Penjualan + HPP vs Persediaan)
    const ledgerRows: Prisma.LedgerEntryCreateManyInput[] = [];
    let remainingChangeToDeduct = overpayment;

    for (const p of activePayments) {
      let netAmount = p.amountDec;
      if (
        p.channelId === PaymentChannelId.PETTYCASH &&
        remainingChangeToDeduct.gt(0)
      ) {
        const deduct = Prisma.Decimal.min(netAmount, remainingChangeToDeduct);
        netAmount = roundMoney(netAmount.sub(deduct));
        remainingChangeToDeduct = roundMoney(
          remainingChangeToDeduct.sub(deduct),
        );
      }

      if (netAmount.lte(0)) continue;

      const debitPath =
        p.channelId === PaymentChannelId.PETTYCASH
          ? "asset/cash/pettycash"
          : p.channelId === PaymentChannelId.CREDIT
            ? `asset/receivable/customers/${customer!.id}`
            : `asset/bank/${p.channelId.toLowerCase()}`;

      ledgerRows.push({
        apotekId: ctx.apotek.id,
        referenceType: LedgerReferenceType.SALE_INVOICE,
        saleInvoiceId: invoice.id,
        accountPath: debitPath,
        debit: netAmount,
        credit: D(0),
        notes: `Penerimaan ${p.label} Struk ${sysInvoiceCode}`,
        userCreatedAt: now,
      });

      if (p.channelId !== PaymentChannelId.CREDIT) {
        const resolvedAcc = await resolveCashAccountForChannel(
          tx,
          ctx.apotek.id,
          p.channelId,
        );
        if (resolvedAcc) {
          const mdrFee = roundMoney(
            netAmount.mul(resolvedAcc.mdrPercent).div(100),
          );
          await recordCashMovement(tx, {
            apotekId: ctx.apotek.id,
            cashAccountId: resolvedAcc.cashAccountId,
            transactionType: CashTransactionType.IN,
            category: CashTransactionCategory.SALES_RECEIPT,
            amount: netAmount,
            mdrFee,
            transactionDate: now,
            description: `Penjualan ${sysInvoiceCode} (${p.label})`,
            referenceCode: sysInvoiceCode,
            saleInvoiceId: invoice.id,
            createdByUserId: ctx.userId,
          });
          if (mdrFee.gt(0)) {
            ledgerRows.push(
              {
                apotekId: ctx.apotek.id,
                referenceType: LedgerReferenceType.SALE_INVOICE,
                saleInvoiceId: invoice.id,
                accountPath: "expense/mdr_fee",
                debit: mdrFee,
                credit: D(0),
                notes: `Biaya MDR ${p.label} Struk ${sysInvoiceCode}`,
                userCreatedAt: now,
              },
              {
                apotekId: ctx.apotek.id,
                referenceType: LedgerReferenceType.SALE_INVOICE,
                saleInvoiceId: invoice.id,
                accountPath: debitPath,
                debit: D(0),
                credit: mdrFee,
                notes: `Potongan MDR ${p.label} Struk ${sysInvoiceCode}`,
                userCreatedAt: now,
              },
            );
          }
        }
      }
    }

    if (grandTotal.gt(0)) {
      ledgerRows.push({
        apotekId: ctx.apotek.id,
        referenceType: LedgerReferenceType.SALE_INVOICE,
        saleInvoiceId: invoice.id,
        accountPath: "revenue/sales",
        debit: D(0),
        credit: grandTotal,
        notes: `Pendapatan Penjualan ${sysInvoiceCode}`,
        userCreatedAt: now,
      });
    }

    const totalCogsMoney = roundMoney(totalCogs);
    if (totalCogsMoney.gt(0)) {
      ledgerRows.push(
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_INVOICE,
          saleInvoiceId: invoice.id,
          accountPath: "expense/cogs",
          debit: totalCogsMoney,
          credit: D(0),
          notes: `HPP Penjualan ${sysInvoiceCode}`,
          userCreatedAt: now,
        },
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_INVOICE,
          saleInvoiceId: invoice.id,
          accountPath: `asset/inventory/warehouse/${warehouse.id}`,
          debit: D(0),
          credit: totalCogsMoney,
          notes: `Persediaan keluar ${sysInvoiceCode}`,
          userCreatedAt: now,
        },
      );
    }

    if (ledgerRows.length > 0) {
      await tx.ledgerEntry.createMany({ data: ledgerRows });
    }

    return invoice.id;
  });

  return getSaleInvoiceDetail(ctx, invoiceId);
}

export async function voidSaleInvoice(
  ctx: ApotekContext,
  id: string,
  input: VoidSaleInput,
): Promise<SaleInvoiceDetail> {
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      { id: string; isVoided: boolean; sysInvoiceCode: string }[]
    >`
      SELECT "id", "isVoided", "sysInvoiceCode"
      FROM "SaleInvoice"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const invoice = locked[0];
    if (!invoice) {
      throw new AppError(404, "SALE_NOT_FOUND", "Struk penjualan tidak ditemukan.");
    }
    if (invoice.isVoided) {
      throw new AppError(
        409,
        "ALREADY_VOIDED",
        "Struk penjualan ini sudah dibatalkan sebelumnya.",
      );
    }

    const saleMutations = await tx.stockMutation.findMany({
      where: {
        apotekId: ctx.apotek.id,
        saleInvoiceId: id,
        mutationType: {
          in: [StockMutationType.SALE_OUT, StockMutationType.PRESCRIPTION_OUT],
        },
      },
    });

    const lotIds = [...new Set(saleMutations.map((m) => m.stockLotId))];
    if (lotIds.length > 0) {
      const lockedLots = await tx.$queryRaw<
        { id: string; qtyRemaining: Prisma.Decimal }[]
      >`
        SELECT "id", "qtyRemaining"
        FROM "StockLot"
        WHERE "id" IN (${Prisma.join(lotIds)})
        FOR UPDATE
      `;
      const lotMap = new Map(lockedLots.map((l) => [l.id, D(l.qtyRemaining)]));

      for (const mut of saleMutations) {
        const qtyRestore = D(mut.qtyDelta).abs();
        const currentRem = lotMap.get(mut.stockLotId) ?? D(0);
        const updatedRem = roundQty(currentRem.add(qtyRestore));
        lotMap.set(mut.stockLotId, updatedRem);

        await tx.stockLot.update({
          where: { id: mut.stockLotId },
          data: { qtyRemaining: updatedRem },
        });

        await tx.stockMutation.create({
          data: {
            apotekId: ctx.apotek.id,
            productId: mut.productId,
            warehouseId: mut.warehouseId,
            stockLotId: mut.stockLotId,
            mutationType: StockMutationType.SALE_RETURN_IN,
            qtyDelta: qtyRestore,
            unitCost: mut.unitCost,
            priceSell: mut.priceSell,
            priceDiscount: mut.priceDiscount,
            saleInvoiceId: id,
            prescriptionId: mut.prescriptionId,
            notes: `Void Struk ${invoice.sysInvoiceCode}: ${input.voidedNotes}`,
          },
        });
      }
    }

    // Kembalikan status resep terkait ke OPEN bila ada
    const linkedPrescriptions = await tx.saleItem.findMany({
      where: {
        saleInvoiceId: id,
        prescriptionId: { not: null },
      },
      select: { prescriptionId: true },
    });
    const rxIds = [
      ...new Set(
        linkedPrescriptions
          .map((i) => i.prescriptionId)
          .filter((rxId): rxId is string => Boolean(rxId)),
      ),
    ];
    if (rxIds.length > 0) {
      await tx.prescription.updateMany({
        where: {
          apotekId: ctx.apotek.id,
          id: { in: rxIds },
          handlingStatus: PrescriptionHandlingStatus.CLOSED,
        },
        data: { handlingStatus: PrescriptionHandlingStatus.OPEN },
      });
    }

    // Balik jurnal akuntansi
    const originalLedgers = await tx.ledgerEntry.findMany({
      where: { apotekId: ctx.apotek.id, saleInvoiceId: id },
    });
    if (originalLedgers.length > 0) {
      const now = new Date();
      await tx.ledgerEntry.createMany({
        data: originalLedgers.map((entry) => ({
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_INVOICE,
          saleInvoiceId: id,
          accountPath: entry.accountPath,
          debit: entry.credit,
          credit: entry.debit,
          ownerId: entry.ownerId,
          notes: `Pembalik Void Struk ${invoice.sysInvoiceCode}: ${input.voidedNotes}`,
          userCreatedAt: now,
        })),
      });
    }

    // Balik mutasi kas penjualan jika ada
    const origCashRows = await tx.cashTransaction.findMany({
      where: {
        apotekId: ctx.apotek.id,
        saleInvoiceId: id,
        transactionType: CashTransactionType.IN,
      },
    });
    for (const cRow of origCashRows) {
      await recordCashMovement(tx, {
        apotekId: ctx.apotek.id,
        cashAccountId: cRow.cashAccountId,
        transactionType: CashTransactionType.OUT,
        category: CashTransactionCategory.SALE_RETURN_REFUND,
        amount: cRow.netAmount,
        transactionDate: new Date(),
        description: `Pembalik Void Struk ${invoice.sysInvoiceCode}: ${input.voidedNotes}`,
        referenceCode: invoice.sysInvoiceCode,
        saleInvoiceId: id,
        createdByUserId: ctx.userId,
      });
    }

    await tx.saleInvoice.update({
      where: { id },
      data: {
        isVoided: true,
        voidedAt: new Date(),
        voidedNotes: input.voidedNotes,
      },
    });
  });

  return getSaleInvoiceDetail(ctx, id);
}
