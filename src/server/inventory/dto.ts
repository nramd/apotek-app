import type {
  StockAdjustmentReason,
  StockOpnameStatus,
  StockTransferStatus,
} from "@prisma/client";

export type ExpiringLotRow = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  warehouseId: string;
  warehouseName: string;
  rackName: string | null;
  batchCode: string;
  expireDate: string;
  daysLeft: number;
  qtyRemaining: string;
  unitLabel: string;
  unitCost: string;
  stockValue: string;
};

export type ExpiredDisposalDto = {
  id: string;
  code: string;
  warehouseName: string;
  productName: string;
  batchCode: string;
  expireDate: string;
  qtyDisposed: string;
  unitLabel: string;
  unitCost: string;
  totalLossValue: string;
  method: string;
  witnessName: string | null;
  notes: string | null;
  disposedAt: string;
};

export type StockOpnameListItem = {
  id: string;
  code: string;
  warehouseId: string;
  warehouseName: string;
  rackName: string | null;
  status: StockOpnameStatus;
  itemCount: number;
  totalDiffValue: string;
  notes: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type StockOpnameItemDto = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  stockLotId: string;
  batchCode: string;
  expireDate: string;
  unitLabel: string;
  unitCost: string;
  systemQty: string;
  physicalQty: string;
  diffQty: string;
  diffValue: string;
  notes: string | null;
};

export type StockOpnameDetail = StockOpnameListItem & {
  rackLocationId: string | null;
  items: StockOpnameItemDto[];
};

export type StockAdjustmentItemDto = {
  id: string;
  productName: string;
  batchCode: string;
  expireDate: string;
  unitLabel: string;
  unitCost: string;
  qtyBefore: string;
  qtyDelta: string;
  qtyAfter: string;
  diffValue: string;
  notes: string | null;
};

export type StockAdjustmentDto = {
  id: string;
  code: string;
  warehouseId: string;
  warehouseName: string;
  reason: StockAdjustmentReason;
  adjustmentDate: string;
  totalDiffValue: string;
  notes: string | null;
  items: StockAdjustmentItemDto[];
};

export type StockTransferItemDto = {
  id: string;
  productId: string;
  productName: string;
  sourceStockLotId: string;
  targetStockLotId: string | null;
  packagingUnitLabel: string;
  batchCode: string;
  expireDate: string;
  qty: string;
  baseQty: string;
  unitCost: string;
  subtotalValue: string;
};

export type StockTransferDto = {
  id: string;
  code: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  status: StockTransferStatus;
  transferDate: string;
  totalValue: string;
  notes: string | null;
  completedAt: string | null;
  items: StockTransferItemDto[];
};

export type InventoryLotOption = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  batchCode: string;
  expireDate: string;
  qtyRemaining: string;
  unitCost: string;
  defaultUnitLabel: string;
  units: {
    id: string;
    label: string;
    dividend: string;
    divisor: string;
    isDefault: boolean;
  }[];
};

export type ProductConditionSummary = {
  sellableCount: number;
  notSellableCount: number;
  lowStockCount: number;
  outOfStockCount: number;
};

export type BarcodeProductRow = {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  rackName: string | null;
  defaultUnitLabel: string;
  baseSellPrice: string | null;
};
