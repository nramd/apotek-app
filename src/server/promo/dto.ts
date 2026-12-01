import type { DiscountType } from "@prisma/client";

export type ProductBundleItemDto = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  packagingUnitId: string;
  packagingUnitLabel: string;
  qty: string;
  regularSubtotal: string;
};

export type ProductBundleDto = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  bundlePrice: string;
  regularTotal: string;
  savingsAmount: string;
  startsAt: string | null;
  endsAt: string | null;
  quota: number | null;
  usedCount: number;
  isActive: boolean;
  items: ProductBundleItemDto[];
};

export type ProductPromoDto = {
  id: string;
  code: string;
  name: string;
  productId: string;
  productName: string;
  packagingUnitId: string | null;
  packagingUnitLabel: string | null;
  discountType: DiscountType;
  discountValue: string;
  minQty: string;
  startsAt: string;
  endsAt: string;
  quota: number | null;
  usedCount: number;
  isActive: boolean;
  notes: string | null;
};

export type VoucherDto = {
  id: string;
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: string;
  maxDiscountValue: string | null;
  minPurchaseAmount: string;
  requireCustomer: boolean;
  membershipCode: string | null;
  startsAt: string;
  endsAt: string;
  quota: number | null;
  usedCount: number;
  maxUsesPerCustomer: number | null;
  redemptionCount: number;
  isActive: boolean;
  notes: string | null;
};

export type VoucherValidationResultDto = {
  voucherId: string;
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: string;
  maxDiscountValue: string | null;
  discountAmount: string;
};
