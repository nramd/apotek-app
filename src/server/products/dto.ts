import type {
  DrugClassification,
  PriceChannel,
  PriceSellType,
  SalesCommissionType,
} from "@prisma/client";

export type ProductUnitDto = {
  id: string;
  code: string;
  label: string;
  isDefault: boolean;
  isBpomReportingUnit: boolean;
  dividend: string;
  divisor: string;
  locked: boolean;
};

export type ProductPriceTierDto = {
  id: string;
  packagingUnitId: string | null;
  unitCode: string;
  unitLabel: string;
  channel: PriceChannel;
  value: string;
  minQty: number | null;
  membershipCode: string | null;
  notes: string | null;
};

export type ProductStockLotDto = {
  id: string;
  batchCode: string;
  expireDate: string;
  unitCost: string;
  qtyInitial: string;
  qtyRemaining: string;
  suppliedAt: string;
  warehouseName: string;
};

export type ProductUnitStockSummary = {
  label: string;
  qty: string;
  ratioLabel: string;
  sellPrice: string | null;
  isDefault: boolean;
};

export type ProductListItem = {
  id: string;
  name: string;
  zatAktif: string | null;
  sku: string | null;
  barcode: string | null;
  drugClassification: DrugClassification;
  isPrescriptionRequired: boolean;
  rackLocationName: string | null;
  stockTotalBase: string;
  defaultUnitLabel: string;
  largestUnitLabel: string | null;
  largestUnitQty: string | null;
  nearestExpireDate: string | null;
  nearestBatchCode: string | null;
  activeBatchCount: number;
  priceBuyRef: string;
  latestUnitCost: string | null;
  baseSellPrice: string | null;
  largestSellPrice: string | null;
  unitStocks: ProductUnitStockSummary[];
  stockMinimum: number;
  allowedToSell: boolean;
};

export type ProductStockCardRange = "30d" | "90d" | "all";

export type ProductStockCardFefoLot = {
  id: string;
  fefoRank: number;
  batchCode: string;
  warehouseId: string;
  warehouseName: string;
  expireDate: string;
  suppliedAt: string;
  qtyInitial: string;
  qtyRemaining: string;
  unitCost: string;
  stockValue: string;
};

export type ProductStockCardMutation = {
  id: string;
  createdAt: string;
  warehouseName: string;
  mutationType: string;
  batchCode: string;
  expireDate: string;
  documentCode: string;
  balanceBefore: string;
  qtyDelta: string;
  balanceAfter: string;
  unitCost: string;
  notes: string | null;
};

export type ProductStockCardDrawerDto = {
  product: {
    id: string;
    name: string;
    zatAktif: string | null;
    sku: string | null;
    barcode: string | null;
    drugClassification: DrugClassification;
    isPrescriptionRequired: boolean;
    rackLocationName: string | null;
    stockMinimum: number;
    stockMaximum: number;
    priceBuyRef: string;
    priceHet: string;
    defaultUnitLabel: string;
    units: {
      id: string;
      label: string;
      isDefault: boolean;
      dividend: string;
      divisor: string;
      ratioLabel: string;
      sellPrice: string | null;
    }[];
  };
  range: ProductStockCardRange;
  from: string;
  to: string;
  warehouseId: string | null;
  summary: {
    openingQty: string;
    qtyIn: string;
    qtyOut: string;
    closingQty: string;
    currentStockQty: string;
    totalStockValue: string;
    activeBatchCount: number;
    nearestExpireDate: string | null;
  };
  fefoLots: ProductStockCardFefoLot[];
  mutations: ProductStockCardMutation[];
  warehouses: { id: string; name: string }[];
};

export type ProductDetail = {
  id: string;
  name: string;
  productType: string;
  sku: string | null;
  barcode: string | null;
  nie: string | null;
  manufacturer: string | null;
  sediaan: string | null;
  zatAktif: string | null;
  drugClassification: DrugClassification;
  isPrescriptionRequired: boolean;
  indication: string | null;
  notes: string | null;
  rackLocationId: string | null;
  taxId: string | null;
  categoryIds: string[];
  priceBuyRef: string;
  priceHet: string;
  priceSellType: PriceSellType;
  salesCommissionType: SalesCommissionType;
  salesCommissionValue: string;
  stockMinimum: number;
  stockMaximum: number;
  targetRestockPeriod: number;
  allowedToSell: boolean;
  displayInCatalog: boolean;
  hasStockLots: boolean;
  units: ProductUnitDto[];
  priceSellTiers: ProductPriceTierDto[];
  stockLots: ProductStockLotDto[];
};

export type ProductFormLookups = {
  racks: { id: string; name: string; warehouseName: string }[];
  taxes: { id: string; code: string; label: string; percentage: string }[];
  categories: { id: string; name: string }[];
  unitCatalogs: { id: string; code: string; label: string }[];
};
