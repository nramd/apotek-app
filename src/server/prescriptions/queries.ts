import "server-only";
import { ContactType, DrugClassification, PriceChannel, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import type { PageMeta } from "@/lib/api/response";
import { D } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { PrescriptionListQuery } from "@/lib/validation/prescription";
import type {
  ConcoctionTemplateDto,
  PrescriptionDetail,
  PrescriptionFormLookups,
  PrescriptionListItem,
} from "@/server/prescriptions/dto";

const SIPNAP_SET = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

export async function listConcoctionTemplates(
  ctx: ApotekContext,
): Promise<ConcoctionTemplateDto[]> {
  const rows = await prisma.concoctionTemplate.findMany({
    where: {
      apotekId: ctx.apotek.id,
      deletedAt: null,
    },
    orderBy: { name: "asc" },
    include: {
      ingredients: {
        include: {
          product: { select: { name: true } },
          packagingUnit: { select: { label: true } },
        },
      },
    },
  });

  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    notes: t.notes,
    outputPackagingKey: t.outputPackagingKey,
    outputPackagingName: t.outputPackagingName,
    ingredients: t.ingredients.map((ing) => ({
      id: ing.id,
      productId: ing.productId,
      productName: ing.product.name,
      packagingUnitId: ing.packagingUnitId,
      packagingUnitLabel: ing.packagingUnit.label,
      qty: ing.qty.toFixed(4),
      notes: ing.notes,
    })),
  }));
}

export async function listPrescriptions(
  ctx: ApotekContext,
  query: PrescriptionListQuery,
): Promise<{ items: PrescriptionListItem[]; meta: PageMeta }> {
  const where: Prisma.PrescriptionWhereInput = {
    apotekId: ctx.apotek.id,
    ...(query.status ? { handlingStatus: query.status } : {}),
    ...(query.q
      ? {
          OR: [
            { prescriptionCode: { contains: query.q, mode: "insensitive" } },
            { name: { contains: query.q, mode: "insensitive" } },
            { customer: { is: { name: { contains: query.q, mode: "insensitive" } } } },
            { physician: { is: { name: { contains: query.q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [total, rows] = await prisma.$transaction([
    prisma.prescription.count({ where }),
    prisma.prescription.findMany({
      where,
      orderBy: [{ prescriptionDate: "desc" }, { createdAt: "desc" }],
      skip,
      take: query.pageSize,
      include: {
        customer: { select: { name: true } },
        physician: {
          select: {
            name: true,
            physicianProfile: { select: { sip: true } },
          },
        },
        items: {
          select: {
            product: { select: { drugClassification: true } },
          },
        },
        concoctions: {
          select: {
            components: {
              select: {
                product: { select: { drugClassification: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    items: rows.map((rx) => {
      const hasSipnap =
        rx.items.some((i) => SIPNAP_SET.has(i.product.drugClassification)) ||
        rx.concoctions.some((c) =>
          c.components.some((comp) =>
            SIPNAP_SET.has(comp.product.drugClassification),
          ),
        );

      return {
        id: rx.id,
        prescriptionCode: rx.prescriptionCode,
        prescriptionDate: rx.prescriptionDate.toISOString().slice(0, 10),
        name: rx.name,
        handlingStatus: rx.handlingStatus,
        customerName: rx.customer.name,
        physicianName: rx.physician.name,
        physicianSip: rx.physician.physicianProfile?.sip ?? "-",
        itemCount: rx.items.length,
        concoctionCount: rx.concoctions.length,
        grandTotal: rx.grandTotal.toFixed(2),
        hasSipnap,
      };
    }),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getPrescriptionDetail(
  ctx: ApotekContext,
  id: string,
): Promise<PrescriptionDetail> {
  const rx = await prisma.prescription.findFirst({
    where: {
      id,
      apotekId: ctx.apotek.id,
    },
    include: {
      customer: { select: { name: true, address: true } },
      physician: {
        select: {
          name: true,
          address: true,
          physicianProfile: { select: { sip: true } },
        },
      },
      items: {
        include: {
          product: { select: { name: true, drugClassification: true } },
          packagingUnit: { select: { label: true } },
        },
      },
      concoctions: {
        include: {
          components: {
            include: {
              product: { select: { name: true, drugClassification: true } },
              packagingUnit: { select: { label: true } },
            },
          },
        },
      },
    },
  });

  if (!rx) {
    throw new AppError(404, "PRESCRIPTION_NOT_FOUND", "Resep tidak ditemukan.");
  }

  const hasSipnap =
    rx.items.some((i) => SIPNAP_SET.has(i.product.drugClassification)) ||
    rx.concoctions.some((c) =>
      c.components.some((comp) =>
        SIPNAP_SET.has(comp.product.drugClassification),
      ),
    );

  return {
    id: rx.id,
    prescriptionCode: rx.prescriptionCode,
    prescriptionDate: rx.prescriptionDate.toISOString().slice(0, 10),
    name: rx.name,
    handlingStatus: rx.handlingStatus,
    customerId: rx.customerId,
    customerName: rx.customer.name,
    customerAddress: rx.customer.address,
    physicianId: rx.physicianId,
    physicianName: rx.physician.name,
    physicianAddress: rx.physician.address,
    physicianSip: rx.physician.physicianProfile?.sip ?? "-",
    priceEmbalase: rx.priceEmbalase.toFixed(2),
    priceService: rx.priceService.toFixed(2),
    priceShipping: rx.priceShipping.toFixed(2),
    priceDiscount: rx.priceDiscount.toFixed(2),
    grandTotal: rx.grandTotal.toFixed(2),
    notes: rx.notes,
    hasSipnap,
    items: rx.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      drugClassification: item.product.drugClassification,
      packagingUnitId: item.packagingUnitId,
      packagingUnitLabel: item.packagingUnit.label,
      qty: item.qty.toFixed(4),
      priceSell: item.priceSell.toFixed(2),
      priceSellPerPackage: item.priceSellPerPackage.toFixed(2),
      subtotal: item.subtotal.toFixed(2),
      notes: item.notes,
    })),
    concoctions: rx.concoctions.map((conc) => ({
      id: conc.id,
      templateId: conc.templateId,
      name: conc.name,
      notes: conc.notes,
      qty: conc.qty.toFixed(4),
      packagingUnitLabel: conc.packagingUnitLabel,
      grandTotal: conc.grandTotal.toFixed(2),
      components: conc.components.map((comp) => ({
        id: comp.id,
        productId: comp.productId,
        productName: comp.product.name,
        drugClassification: comp.product.drugClassification,
        packagingUnitId: comp.packagingUnitId,
        packagingUnitLabel: comp.packagingUnit.label,
        qty: comp.qty.toFixed(4),
        priceSell: comp.priceSell.toFixed(2),
        priceSellPerPackage: comp.priceSellPerPackage.toFixed(2),
        subtotal: comp.subtotal.toFixed(2),
        notes: comp.notes,
      })),
    })),
  };
}

export async function getPrescriptionFormLookups(
  ctx: ApotekContext,
): Promise<PrescriptionFormLookups> {
  const [products, stockAggs, customers, physicians, templates] =
    await Promise.all([
      prisma.product.findMany({
        where: {
          apotekId: ctx.apotek.id,
          deletedAt: null,
          allowedToSell: true,
        },
        orderBy: { name: "asc" },
        include: {
          packagingUnits: { orderBy: [{ isDefault: "desc" }, { label: "asc" }] },
          priceSellTiers: { where: { channel: PriceChannel.OFFLINE } },
        },
      }),
      prisma.stockLot.groupBy({
        by: ["productId"],
        where: {
          apotekId: ctx.apotek.id,
          warehouseId: ctx.warehouse.id,
          qtyRemaining: { gt: 0 },
        },
        _sum: { qtyRemaining: true },
      }),
      prisma.contact.findMany({
        where: {
          apotekId: ctx.apotek.id,
          contactType: ContactType.CUSTOMER,
          deletedAt: null,
        },
        orderBy: { name: "asc" },
        include: { customerProfile: true },
      }),
      prisma.contact.findMany({
        where: {
          apotekId: ctx.apotek.id,
          contactType: ContactType.PHYSICIAN,
          deletedAt: null,
        },
        orderBy: { name: "asc" },
        include: { physicianProfile: true },
      }),
      listConcoctionTemplates(ctx),
    ]);

  const stockMap = new Map(
    stockAggs.map((s) => [s.productId, s._sum.qtyRemaining ?? D(0)]),
  );

  return {
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      drugClassification: p.drugClassification,
      priceSellType: p.priceSellType,
      stockTotalBase: (stockMap.get(p.id) ?? D(0)).toFixed(4),
      units: p.packagingUnits.map((u) => ({
        id: u.id,
        code: u.code,
        label: u.label,
        isDefault: u.isDefault,
        dividend: u.dividend.toFixed(6),
        divisor: u.divisor.toFixed(6),
      })),
      tiers: p.priceSellTiers.map((t) => ({
        id: t.id,
        packagingUnitId: t.packagingUnitId,
        channel: t.channel,
        value: t.value.toFixed(2),
        minQty: t.minQty,
        membershipCode: t.membershipCode,
      })),
    })),
    customers: customers
      .filter((c) => Boolean(c.customerProfile))
      .map((c) => ({
        id: c.id,
        name: c.name,
        address: c.address,
        medicalRecordCode: c.customerProfile!.medicalRecordCode,
        membershipCode: c.customerProfile!.membershipCode,
      })),
    physicians: physicians
      .filter((d) => Boolean(d.physicianProfile))
      .map((d) => ({
        id: d.id,
        name: d.name,
        address: d.address,
        sip: d.physicianProfile!.sip,
        specialization: d.physicianProfile!.specialization,
      })),
    templates,
  };
}
