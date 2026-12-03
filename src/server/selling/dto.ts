import type {
  DrugClassification,
  LostSaleReason,
  PaymentChannelId,
  PriceChannel,
  PriceSellType,
  ReturnSettlementType,
} from "@prisma/client";
import type {
  ProductBundleDto,
  ProductPromoDto,
} from "@/server/promo/dto";

export type SaleInvoiceListItem = {
  id: string;
  sysInvoiceCode: string;
  accessCode: string;
  sessionCode: string;
  warehouseName: string;
  customerName: string | null;
  physicianName: string | null;
  grandTotal: string;
  totalPayment: string;
  changeAmount: string;
  totalCogs: string;
  itemCount: number;
  paymentSummary: string;
  userCreatedAt: string;
  isVoided: boolean;
};

export type SaleInvoiceItemDto = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  packagingUnitLabel: string;
  qty: string;
  baseQty: string;
  priceSell: string;
  priceSellPerPackage: string;
  subtotalDiscount: string;
  subtotal: string;
  cogsTotal: string;
  notes: string | null;
};

export type SaleMutationDto = {
  id: string;
  productId: string;
  productName: string;
  batchCode: string;
  expireDate: string;
  mutationType: string;
  qtyDelta: string;
  unitCost: string;
  notes: string | null;
};

export type SaleInvoiceDetail = {
  id: string;
  sysInvoiceCode: string;
  accessCode: string;
  extInvoiceCode: string | null;
  warehouseName: string;
  sessionCode: string;
  customerId: string | null;
  customerName: string | null;
  physicianId: string | null;
  physicianName: string | null;
  priceDiscount: string;
  priceDiscountPoint: string;
  additionalCost: string;
  roundingCost: string;
  priceShipping: string;
  priceEmbalase: string;
  priceService: string;
  voucherCode: string | null;
  voucherDiscount: string;
  grandTotal: string;
  totalPayment: string;
  changeAmount: string;
  totalCogs: string;
  grossProfit: string;
  notes: string | null;
  userCreatedAt: string;
  isVoided: boolean;
  voidedAt: string | null;
  voidedNotes: string | null;
  items: SaleInvoiceItemDto[];
  payments: {
    id: string;
    channelId: PaymentChannelId;
    label: string;
    amount: string;
    paymentDueDate: string | null;
    qrisRef: string | null;
  }[];
  mutations: SaleMutationDto[];
  ledgerEntries: {
    id: string;
    accountPath: string;
    debit: string;
    credit: string;
    notes: string | null;
  }[];
};

export type KasirPosLookups = {
  warehouse: { id: string; name: string };
  cashierSession: { id: string; code: string } | null;
  products: {
    id: string;
    name: string;
    sku: string | null;
    barcode: string | null;
    zatAktif: string | null;
    drugClassification: DrugClassification;
    isPrescriptionRequired: boolean;
    priceSellType: PriceSellType;
    stockTotalBase: string;
    nearestExpireDate: string | null;
    fefoLots: {
      id: string;
      batchCode: string;
      expireDate: string;
      qtyRemaining: string;
    }[];
    units: {
      id: string;
      code: string;
      label: string;
      isDefault: boolean;
      dividend: string;
      divisor: string;
    }[];
    tiers: {
      id: string;
      packagingUnitId: string | null;
      channel: PriceChannel;
      value: string;
      minQty: number | null;
      membershipCode: string | null;
    }[];
  }[];
  customers: {
    id: string;
    name: string;
    address: string | null;
    contactCode: string;
    medicalRecordCode: string;
    membershipCode: string | null;
    totalReceivableLimit: string;
  }[];
  physicians: {
    id: string;
    name: string;
    address: string | null;
    sip: string;
    specialization: string | null;
  }[];
  openPrescriptions: {
    id: string;
    prescriptionCode: string;
    prescriptionDate: string;
    name: string;
    customerId: string;
    customerName: string;
    physicianId: string;
    physicianName: string;
    grandTotal: string;
    summaryText: string;
    hasSipnapItem: boolean;
  }[];
  heldCarts: HeldSaleCartDto[];
  activeBundles: ProductBundleDto[];
  activePromos: ProductPromoDto[];
};

export type SaleReturnListItem = {
  id: string;
  code: string;
  saleInvoiceId: string;
  sysInvoiceCode: string;
  customerName: string | null;
  warehouseName: string;
  returnDate: string;
  settlementType: ReturnSettlementType;
  totalRefund: string;
  totalCogs: string;
  itemCount: number;
  notes: string | null;
};

export type ReturnableSaleInvoiceDto = {
  id: string;
  sysInvoiceCode: string;
  customerName: string | null;
  warehouseName: string;
  userCreatedAt: string;
  items: {
    saleItemId: string;
    productId: string;
    productName: string;
    packagingUnitId: string;
    packagingUnitLabel: string;
    qtySold: string;
    qtyReturned: string;
    qtyReturnable: string;
    netUnitPrice: string;
  }[];
};

export type HeldSaleCartDto = {
  id: string;
  code: string;
  label: string;
  warehouseId: string;
  customerId: string | null;
  customerName: string | null;
  physicianId: string | null;
  payload: Record<string, unknown>;
  grandTotalPreview: string;
  itemCount: number;
  createdAt: string;
};

export type LostSaleDto = {
  id: string;
  code: string;
  productId: string | null;
  productName: string;
  packagingLabel: string | null;
  requestedQty: string;
  estimatedUnitPrice: string;
  estimatedPotentialValue: string;
  reason: LostSaleReason;
  customerId: string | null;
  customerName: string | null;
  notes: string | null;
  occurredAt: string;
};
