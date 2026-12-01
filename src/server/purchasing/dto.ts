import type {
  DiscountType,
  PaymentMethod,
  PurchaseInvoiceStatus,
  PurchaseOrderStatus,
  PurchaseOrderType,
  ReturnSettlementType,
  TaxType,
} from "@prisma/client";

export type PurchaseInvoiceListItem = {
  id: string;
  invoiceCode: string;
  poCode: string | null;
  purchaseOrderId: string | null;
  status: PurchaseInvoiceStatus;
  supplierId: string;
  supplierName: string;
  warehouseName: string;
  invoiceDate: string;
  suppliedAt: string;
  paymentMethod: PaymentMethod;
  paymentDayTerm: number;
  paymentDueDate: string;
  taxType: TaxType;
  grandTotal: string;
  itemCount: number;
  isVoided: boolean;
};

export type PurchaseInvoiceItemDto = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  packagingUnitId: string;
  packagingUnitLabel: string;
  basePackagingUnitLabel: string;
  qty: string;
  unitDividend: string;
  unitDivisor: string;
  baseQty: string;
  baseValue: string;
  cogsValue: string;
  discountType: DiscountType;
  discountPercentage: string;
  discountValue: string;
  taxLabel: string | null;
  taxPercentage: string;
  unitTaxValue: string;
  lineTaxValue: string;
  subtotalValue: string;
  batchCode: string;
  expireDate: string;
  lotQtyRemaining: string | null;
};

export type PurchaseInvoiceDetail = {
  id: string;
  invoiceCode: string;
  extInvoiceCode: string | null;
  poCode: string | null;
  purchaseOrderId: string | null;
  status: PurchaseInvoiceStatus;
  invoiceImagesSrc: string[];
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  sessionCode: string | null;
  invoiceDate: string;
  suppliedAt: string;
  paymentMethod: PaymentMethod;
  paymentDayTerm: number;
  paymentDueDate: string;
  taxType: TaxType;
  enablePkpCalculation: boolean;
  discountType: DiscountType;
  discountPercentage: string;
  discountValue: string;
  additionalCostValue: string;
  cashbackValue: string;
  productTotalValue: string;
  grandTotal: string;
  notes: string | null;
  isVoided: boolean;
  voidedAt: string | null;
  voidedNotes: string | null;
  items: PurchaseInvoiceItemDto[];
  taxes: {
    id: string;
    label: string;
    percentage: string;
    dppValue: string;
    taxValue: string;
  }[];
  ledgerEntries: {
    id: string;
    accountPath: string;
    debit: string;
    credit: string;
    notes: string | null;
  }[];
};

export type PurchaseFormLookups = {
  suppliers: {
    id: string;
    name: string;
    pbfCode: string | null;
    creditPaymentDueInDays: number;
  }[];
  warehouses: {
    id: string;
    name: string;
    isDefault: boolean;
  }[];
  taxes: {
    id: string;
    code: string;
    label: string;
    percentage: string;
  }[];
  products: {
    id: string;
    name: string;
    sku: string | null;
    barcode: string | null;
    taxId: string | null;
    priceBuyRef: string;
    units: {
      id: string;
      code: string;
      label: string;
      isDefault: boolean;
      dividend: string;
      divisor: string;
    }[];
  }[];
};

export type PurchaseOrderListItem = {
  id: string;
  poCode: string;
  poType: PurchaseOrderType;
  status: PurchaseOrderStatus;
  supplierId: string;
  supplierName: string;
  warehouseName: string;
  orderDate: string;
  expectedDate: string | null;
  estimatedTotal: string;
  itemCount: number;
};

export type PurchaseOrderDetail = {
  id: string;
  poCode: string;
  poType: PurchaseOrderType;
  status: PurchaseOrderStatus;
  supplierId: string;
  supplierName: string;
  supplierAddress: string | null;
  supplierPhone: string | null;
  warehouseId: string;
  warehouseName: string;
  orderDate: string;
  expectedDate: string | null;
  estimatedTotal: string;
  notes: string | null;
  items: {
    id: string;
    productId: string;
    productName: string;
    sku: string | null;
    zatAktif: string | null;
    sediaan: string | null;
    packagingUnitId: string;
    packagingUnitLabel: string;
    qtyOrdered: string;
    qtyReceived: string;
    estimatedUnitPrice: string;
    estimatedSubtotal: string;
    notes: string | null;
  }[];
};

export type PurchaseReturnListItem = {
  id: string;
  code: string;
  purchaseInvoiceId: string;
  invoiceCode: string;
  supplierName: string;
  warehouseName: string;
  returnDate: string;
  settlementType: ReturnSettlementType;
  totalValue: string;
  itemCount: number;
  notes: string | null;
};

export type PurchaseReturnableInvoiceDto = {
  id: string;
  invoiceCode: string;
  supplierName: string;
  warehouseName: string;
  invoiceDate: string;
  items: {
    purchaseInvoiceItemId: string;
    productId: string;
    productName: string;
    packagingUnitId: string;
    packagingUnitLabel: string;
    batchCode: string;
    expireDate: string;
    qtyPurchased: string;
    qtyReturned: string;
    qtyReturnable: string;
    lotQtyRemaining: string;
    netUnitValue: string;
  }[];
};
