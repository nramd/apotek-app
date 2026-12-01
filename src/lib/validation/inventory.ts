import { StockAdjustmentReason } from "@prisma/client";
import { z } from "zod";
import { D } from "@/lib/decimal";
import { zDateOnly, zOptionalText, zQty } from "@/lib/validation/common";

const zPositiveQty = zQty.refine(
  (v) => D(v).gt(0),
  "Kuantitas harus lebih dari 0",
);

export const expiredDisposalCreateSchema = z.object({
  stockLotId: z.string().trim().min(1, "Lot stok wajib dipilih"),
  qtyDisposed: zPositiveQty,
  method: z.string().trim().min(2, "Metode pemusnahan wajib diisi").max(120),
  witnessName: zOptionalText(120),
  notes: zOptionalText(500),
});

export type ExpiredDisposalCreateInput = z.infer<
  typeof expiredDisposalCreateSchema
>;

export const stockOpnameCreateSchema = z.object({
  warehouseId: z.string().trim().min(1, "Gudang wajib dipilih"),
  rackLocationId: zOptionalText(60),
  notes: zOptionalText(500),
});

export type StockOpnameCreateInput = z.infer<typeof stockOpnameCreateSchema>;

export const stockOpnameUpdateSchema = z.object({
  notes: zOptionalText(500),
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        physicalQty: zQty,
        notes: zOptionalText(255),
      }),
    )
    .min(1, "Minimal 1 item opname"),
});

export type StockOpnameUpdateInput = z.infer<typeof stockOpnameUpdateSchema>;

export const stockAdjustmentCreateSchema = z.object({
  warehouseId: z.string().trim().min(1, "Gudang wajib dipilih"),
  reason: z.nativeEnum(StockAdjustmentReason),
  adjustmentDate: zDateOnly,
  notes: zOptionalText(500),
  items: z
    .array(
      z.object({
        stockLotId: z.string().trim().min(1, "Lot wajib dipilih"),
        direction: z.enum(["IN", "OUT"]),
        qty: zPositiveQty,
        notes: zOptionalText(255),
      }),
    )
    .min(1, "Minimal 1 item penyesuaian stok"),
});

export type StockAdjustmentCreateInput = z.infer<
  typeof stockAdjustmentCreateSchema
>;

export const stockTransferCreateSchema = z
  .object({
    fromWarehouseId: z.string().trim().min(1, "Gudang asal wajib dipilih"),
    toWarehouseId: z.string().trim().min(1, "Gudang tujuan wajib dipilih"),
    transferDate: zDateOnly,
    mode: z.enum(["DRAFT", "COMPLETED"]).default("COMPLETED"),
    notes: zOptionalText(500),
    items: z
      .array(
        z.object({
          sourceStockLotId: z.string().trim().min(1, "Lot asal wajib dipilih"),
          packagingUnitId: z.string().trim().min(1, "Satuan wajib dipilih"),
          qty: zPositiveQty,
        }),
      )
      .min(1, "Minimal 1 item perpindahan stok"),
  })
  .refine((v) => v.fromWarehouseId !== v.toWarehouseId, {
    message: "Gudang asal dan gudang tujuan tidak boleh sama",
    path: ["toWarehouseId"],
  });

export type StockTransferCreateInput = z.infer<
  typeof stockTransferCreateSchema
>;
