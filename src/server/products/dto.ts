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
  baseSellPrice: string | null;
  stockMinimum: number;
  allowedToSell: boolean;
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
