import {
  DiscountType,
  LostSaleReason,
  PaymentChannelId,
  PurchaseInvoiceStatus,
  PurchaseOrderType,
  ReturnSettlementType,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  prescriptionFileInput,
  redeemPrescriptionFileInput,
} from "@/lib/validation/prescription";
import {
  purchaseInvoiceInput,
  purchaseOrderInput,
  purchaseReturnInput,
} from "@/lib/validation/purchasing";
import {
  heldSaleCartInput,
  lostSaleInput,
  saleInvoiceInput,
  saleReturnInput,
} from "@/lib/validation/selling";

const CUID_1 = "cm4k1abc000001abcdef12345";
const CUID_2 = "cm4k1abc000002abcdef12345";
const CUID_3 = "cm4k1abc000003abcdef12345";

describe("Tahap 7 Validation Schemas", () => {
  it("validasi purchaseOrderInput & purchaseInvoice draft/PO link", () => {
    const po = purchaseOrderInput.parse({
      poType: PurchaseOrderType.NARKOTIKA,
      supplierId: CUID_1,
      warehouseId: CUID_2,
      orderDate: "2026-12-01",
      expectedDate: "2026-12-05",
      items: [
        {
          productId: CUID_3,
          packagingUnitId: CUID_1,
          qtyOrdered: "5",
          estimatedUnitPrice: "15000",
        },
      ],
    });
    expect(po.poType).toBe(PurchaseOrderType.NARKOTIKA);
    expect(po.items).toHaveLength(1);

    const draftInv = purchaseInvoiceInput.parse({
      supplierId: CUID_1,
      warehouseId: CUID_2,
      invoiceCode: "FKT-DRAFT-001",
      purchaseOrderId: CUID_3,
      status: PurchaseInvoiceStatus.DRAFT,
      invoiceImagesSrc: ["/api/uploads/invoice-image/test.png"],
      invoiceDate: "2026-12-01",
      suppliedAt: "2026-12-01",
      paymentMethod: "TUNAI",
      items: [
        {
          productId: CUID_3,
          packagingUnitId: CUID_1,
          qty: "2",
          baseValue: "10000",
          batchCode: "B001",
          expireDate: "2027-12-31",
        },
      ],
    });
    expect(draftInv.status).toBe(PurchaseInvoiceStatus.DRAFT);

    expect(() =>
      purchaseOrderInput.parse({
        supplierId: CUID_1,
        warehouseId: CUID_2,
        orderDate: "2026-12-01",
        items: [
          {
            productId: CUID_3,
            packagingUnitId: CUID_1,
            qtyOrdered: "0",
          },
        ],
      }),
    ).toThrow();
  });

  it("validasi purchaseReturnInput dan saleReturnInput", () => {
    const pr = purchaseReturnInput.parse({
      purchaseInvoiceId: CUID_1,
      returnDate: "2026-12-01",
      settlementType: ReturnSettlementType.CREDIT_NOTE,
      items: [{ purchaseInvoiceItemId: CUID_2, qty: "1.5000", reason: "Kemasan rusak" }],
    });
    expect(pr.settlementType).toBe(ReturnSettlementType.CREDIT_NOTE);

    const sr = saleReturnInput.parse({
      saleInvoiceId: CUID_1,
      returnDate: "2026-12-01",
      settlementType: ReturnSettlementType.CASH,
      items: [{ saleItemId: CUID_2, qty: "1" }],
    });
    expect(sr.settlementType).toBe(ReturnSettlementType.CASH);

    expect(() =>
      purchaseReturnInput.parse({
        purchaseInvoiceId: CUID_1,
        returnDate: "2026-12-01",
        items: [{ purchaseInvoiceItemId: CUID_2, qty: "0" }],
      }),
    ).toThrow();

    expect(() =>
      saleReturnInput.parse({
        saleInvoiceId: CUID_1,
        returnDate: "2026-12-01",
        items: [{ saleItemId: CUID_2, qty: "0" }],
      }),
    ).toThrow();
  });

  it("validasi diskon persen saleInvoiceInput, heldSaleCartInput & lostSaleInput", () => {
    const sale = saleInvoiceInput.parse({
      discountType: DiscountType.PERCENT,
      discountPercentage: "10",
      items: [
        {
          productId: CUID_1,
          packagingUnitId: CUID_2,
          qty: "2",
        },
      ],
      payments: [
        {
          channelId: PaymentChannelId.PETTYCASH,
          label: "Uang Tunai",
          amount: "50000",
        },
      ],
    });
    expect(sale.discountType).toBe(DiscountType.PERCENT);

    const held = heldSaleCartInput.parse({
      label: "Antrean Pasien Budi",
      payload: { cart: [], notes: "Tunggu racikan" },
      grandTotalPreview: "25000",
      itemCount: 2,
    });
    expect(held.itemCount).toBe(2);

    const lost = lostSaleInput.parse({
      productName: "Cefixime 200mg",
      requestedQty: "10",
      estimatedUnitPrice: "4500",
      reason: LostSaleReason.NOT_AVAILABLE,
    });
    expect(lost.reason).toBe(LostSaleReason.NOT_AVAILABLE);

    expect(() =>
      lostSaleInput.parse({
        productName: "Obat X",
        requestedQty: "0",
      }),
    ).toThrow();
  });

  it("validasi prescriptionFileInput (termasuk batas iter 1..12) dan redeemPrescriptionFileInput", () => {
    const file = prescriptionFileInput.parse({
      prescriptionDate: "2026-12-01",
      iterRx: 3,
      customerId: CUID_1,
      physicianId: CUID_2,
      items: [
        {
          productId: CUID_3,
          packagingUnitId: CUID_1,
          qty: "10",
          text: "3 x 1 tablet sesudah makan",
        },
      ],
    });
    expect(file.iterRx).toBe(3);

    const redeem = redeemPrescriptionFileInput.parse({
      prescriptionDate: "2026-12-01",
      items: [{ prescriptionFileItemId: CUID_2, qty: "10" }],
    });
    expect(redeem.items).toHaveLength(1);

    expect(() =>
      prescriptionFileInput.parse({
        prescriptionDate: "2026-12-01",
        iterRx: 0,
        customerId: CUID_1,
        physicianId: CUID_2,
        items: [{ productId: CUID_3, packagingUnitId: CUID_1, qty: "10" }],
      }),
    ).toThrow();

    expect(() =>
      prescriptionFileInput.parse({
        prescriptionDate: "2026-12-01",
        iterRx: 13,
        customerId: CUID_1,
        physicianId: CUID_2,
        items: [{ productId: CUID_3, packagingUnitId: CUID_1, qty: "10" }],
      }),
    ).toThrow();

    expect(() =>
      redeemPrescriptionFileInput.parse({
        prescriptionDate: "2026-12-01",
        items: [{ prescriptionFileItemId: CUID_2, qty: "0" }],
      }),
    ).toThrow();
  });
});
