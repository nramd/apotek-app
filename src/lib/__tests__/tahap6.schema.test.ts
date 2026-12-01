import { StockAdjustmentReason } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  expiredDisposalCreateSchema,
  stockAdjustmentCreateSchema,
  stockOpnameCreateSchema,
  stockOpnameUpdateSchema,
  stockTransferCreateSchema,
} from "@/lib/validation/inventory";

describe("Tahap 6 Inventory Validation Schemas", () => {
  it("validasi pemusnahan stok ED", () => {
    const valid = expiredDisposalCreateSchema.parse({
      stockLotId: "lot-1",
      qtyDisposed: "5.0000",
      method: "Dibakar / Pihak Ketiga B3",
      witnessName: "Dinkes Kota",
      notes: "",
    });
    expect(valid.qtyDisposed).toBe("5.0000");
    expect(valid.notes).toBeNull();

    expect(() =>
      expiredDisposalCreateSchema.parse({
        stockLotId: "lot-1",
        qtyDisposed: "0",
        method: "Dibakar",
      }),
    ).toThrow();
  });

  it("validasi pembuatan & update draft stok opname", () => {
    const create = stockOpnameCreateSchema.parse({
      warehouseId: "wh-1",
      rackLocationId: "",
      notes: "Opname bulanan",
    });
    expect(create.rackLocationId).toBeNull();

    const update = stockOpnameUpdateSchema.parse({
      items: [{ id: "item-1", physicalQty: "0.0000", notes: "" }],
    });
    expect(update.items[0].physicalQty).toBe("0.0000");

    expect(() =>
      stockOpnameUpdateSchema.parse({
        items: [{ id: "item-1", physicalQty: "-2" }],
      }),
    ).toThrow();
  });

  it("validasi penyesuaian stok manual", () => {
    const valid = stockAdjustmentCreateSchema.parse({
      warehouseId: "wh-1",
      reason: StockAdjustmentReason.RUSAK,
      adjustmentDate: "2026-12-01",
      items: [
        { stockLotId: "lot-1", direction: "OUT", qty: "2" },
      ],
    });
    expect(valid.reason).toBe(StockAdjustmentReason.RUSAK);

    expect(() =>
      stockAdjustmentCreateSchema.parse({
        warehouseId: "wh-1",
        reason: StockAdjustmentReason.HILANG,
        adjustmentDate: "2026-12-01",
        items: [{ stockLotId: "lot-1", direction: "OUT", qty: "0" }],
      }),
    ).toThrow();
  });

  it("validasi mutasi antar gudang dan tolak gudang asal = tujuan", () => {
    const valid = stockTransferCreateSchema.parse({
      fromWarehouseId: "wh-1",
      toWarehouseId: "wh-2",
      transferDate: "2026-12-01",
      mode: "COMPLETED",
      items: [{ sourceStockLotId: "lot-1", packagingUnitId: "unit-1", qty: "1" }],
    });
    expect(valid.mode).toBe("COMPLETED");

    expect(() =>
      stockTransferCreateSchema.parse({
        fromWarehouseId: "wh-1",
        toWarehouseId: "wh-1",
        transferDate: "2026-12-01",
        items: [{ sourceStockLotId: "lot-1", packagingUnitId: "unit-1", qty: "1" }],
      }),
    ).toThrow();
  });
});
