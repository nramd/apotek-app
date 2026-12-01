import { PurchaseOrderType } from "@prisma/client";
import { z } from "zod";
import { D } from "@/lib/decimal";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zQty,
} from "@/lib/validation/common";

export const bulkPriceUpdateItemSchema = z.object({
  productId: z.string().cuid("Produk tidak valid"),
  packagingUnitId: z.string().cuid("Satuan tidak valid"),
  newSellingPrice: zMoney.refine((v) => D(v).gt(0), "Harga jual baru harus > 0"),
  updateBuyRef: zMoney.optional(),
});

export const bulkPriceUpdateSchema = z.object({
  items: z
    .array(bulkPriceUpdateItemSchema)
    .min(1, "Pilih minimal 1 produk untuk diperbarui")
    .max(200),
});

export const defectaAutoPoItemSchema = z.object({
  productId: z.string().cuid("Produk tidak valid"),
  packagingUnitId: z.string().cuid("Satuan tidak valid"),
  qtyOrdered: zQty.refine((v) => D(v).gt(0), "Qty pesanan harus > 0"),
  estimatedUnitPrice: zMoney,
});

export const defectaAutoPoSchema = z.object({
  supplierId: z.string().cuid("Supplier wajib dipilih"),
  warehouseId: z.string().cuid("Gudang tujuan wajib dipilih"),
  poType: z.enum(PurchaseOrderType).default(PurchaseOrderType.REGULER),
  expectedDate: zDateOnly.nullable().optional(),
  notes: zOptionalText(500),
  items: z
    .array(defectaAutoPoItemSchema)
    .min(1, "Pilih minimal 1 produk untuk dibuatkan PO")
    .max(100),
});

export type BulkPriceUpdateInput = z.output<typeof bulkPriceUpdateSchema>;
export type DefectaAutoPoInput = z.output<typeof defectaAutoPoSchema>;
