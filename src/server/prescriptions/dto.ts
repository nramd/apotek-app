import type {
  DrugClassification,
  PrescriptionFileHandlingStatus,
  PrescriptionHandlingStatus,
  PriceChannel,
  PriceSellType,
} from "@prisma/client";

export type ConcoctionTemplateDto = {
  id: string;
  name: string;
  notes: string | null;
  outputPackagingKey: string;
  outputPackagingName: string;
  ingredients: {
    id: string;
    productId: string;
    productName: string;
    packagingUnitId: string;
    packagingUnitLabel: string;
    qty: string;
    notes: string | null;
  }[];
};

export type PrescriptionListItem = {
  id: string;
  prescriptionCode: string;
  prescriptionDate: string;
  name: string;
  handlingStatus: PrescriptionHandlingStatus;
  customerName: string;
  physicianName: string;
  physicianSip: string;
  itemCount: number;
  concoctionCount: number;
  grandTotal: string;
  hasSipnap: boolean;
};

export type PrescriptionDetail = {
  id: string;
  prescriptionCode: string;
  prescriptionDate: string;
  name: string;
  handlingStatus: PrescriptionHandlingStatus;
  customerId: string;
  customerName: string;
  customerAddress: string | null;
  physicianId: string;
  physicianName: string;
  physicianAddress: string | null;
  physicianSip: string;
  priceEmbalase: string;
  priceService: string;
  priceShipping: string;
  priceDiscount: string;
  grandTotal: string;
  notes: string | null;
  hasSipnap: boolean;
  items: {
    id: string;
    productId: string;
    productName: string;
    drugClassification: DrugClassification;
    packagingUnitId: string;
    packagingUnitLabel: string;
    qty: string;
    priceSell: string;
    priceSellPerPackage: string;
    subtotal: string;
    notes: string | null;
  }[];
  concoctions: {
    id: string;
    templateId: string | null;
    name: string;
    notes: string | null;
    qty: string;
    packagingUnitLabel: string;
    grandTotal: string;
    components: {
      id: string;
      productId: string;
      productName: string;
      drugClassification: DrugClassification;
      packagingUnitId: string;
      packagingUnitLabel: string;
      qty: string;
      priceSell: string;
      priceSellPerPackage: string;
      subtotal: string;
      notes: string | null;
    }[];
  }[];
};

export type PrescriptionFormLookups = {
  products: {
    id: string;
    name: string;
    sku: string | null;
    drugClassification: DrugClassification;
    priceSellType: PriceSellType;
    stockTotalBase: string;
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
    medicalRecordCode: string;
    membershipCode: string | null;
  }[];
  physicians: {
    id: string;
    name: string;
    address: string | null;
    sip: string;
    specialization: string | null;
  }[];
  templates: ConcoctionTemplateDto[];
};

export type PrescriptionFileListItem = {
  id: string;
  prescriptionCode: string;
  prescriptionDate: string;
  rxCategory: string;
  inputType: string;
  iterRx: number;
  handlingStatus: PrescriptionFileHandlingStatus;
  isPartiallyRedeemed: boolean;
  customerName: string;
  physicianName: string;
  itemCount: number;
  prescriptionCount: number;
  hasSipnap: boolean;
};

export type PrescriptionFileDetail = {
  id: string;
  prescriptionCode: string;
  prescriptionDate: string;
  rxCategory: string;
  inputType: string;
  iterRx: number;
  handlingStatus: PrescriptionFileHandlingStatus;
  isPartiallyRedeemed: boolean;
  customerId: string;
  customerName: string;
  customerAddress: string | null;
  physicianId: string;
  physicianName: string;
  physicianAddress: string | null;
  physicianSip: string;
  pharmacistName: string | null;
  pharmacistSipa: string | null;
  pharmacistStraNumber: string | null;
  notes: string | null;
  hasSipnap: boolean;
  items: {
    id: string;
    productId: string;
    productName: string;
    drugClassification: DrugClassification;
    packagingUnitId: string;
    packagingUnitLabel: string;
    qty: string;
    maxQty: string;
    redeemedQty: string;
    remainingQty: string;
    copyStatusLabel: string; // "nedet" | "det orig" | "det Nx"
    text: string | null;
    notes: string | null;
  }[];
  prescriptions: {
    id: string;
    prescriptionCode: string;
    prescriptionDate: string;
    handlingStatus: PrescriptionHandlingStatus;
    grandTotal: string;
  }[];
};
