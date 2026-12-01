import type { ApotekRole, SubscriptionStatus } from "@prisma/client";

export type PermissionKey =
  | "POS_OPERATE"
  | "SALE_VOID"
  | "PRESCRIPTION_MANAGE"
  | "INVENTORY_MUTATE"
  | "PURCHASING_MANAGE"
  | "MASTER_MANAGE"
  | "PROMO_MANAGE"
  | "FINANCE_MANAGE"
  | "REPORTS_FINANCIAL"
  | "ANALYTICS_MANAGE"
  | "PRICING_BULK_UPDATE"
  | "SETTINGS_MANAGE"
  | "USERS_MANAGE";

const ROLE_PERMISSIONS: Record<ApotekRole, ReadonlySet<PermissionKey>> = {
  OWNER: new Set<PermissionKey>([
    "POS_OPERATE",
    "SALE_VOID",
    "PRESCRIPTION_MANAGE",
    "INVENTORY_MUTATE",
    "PURCHASING_MANAGE",
    "MASTER_MANAGE",
    "PROMO_MANAGE",
    "FINANCE_MANAGE",
    "REPORTS_FINANCIAL",
    "ANALYTICS_MANAGE",
    "PRICING_BULK_UPDATE",
    "SETTINGS_MANAGE",
    "USERS_MANAGE",
  ]),
  APOTEKER: new Set<PermissionKey>([
    "POS_OPERATE",
    "SALE_VOID",
    "PRESCRIPTION_MANAGE",
    "INVENTORY_MUTATE",
    "PURCHASING_MANAGE",
    "MASTER_MANAGE",
    "PROMO_MANAGE",
    "REPORTS_FINANCIAL",
    "ANALYTICS_MANAGE",
  ]),
  KASIR: new Set<PermissionKey>(["POS_OPERATE", "PRESCRIPTION_MANAGE"]),
};

export function hasRolePermission(
  role: ApotekRole,
  permission: PermissionKey,
): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

const ROLE_NAV_GROUPS: Record<ApotekRole, ReadonlySet<string>> = {
  OWNER: new Set([
    "beranda",
    "penjualan",
    "resep",
    "persediaan",
    "pembelian",
    "master",
    "promo",
    "keuangan",
    "laporan",
    "analisis",
    "pengaturan",
  ]),
  APOTEKER: new Set([
    "beranda",
    "penjualan",
    "resep",
    "persediaan",
    "pembelian",
    "master",
    "promo",
    "laporan",
    "analisis",
  ]),
  KASIR: new Set(["beranda", "penjualan", "resep"]),
};

export function canAccessNavGroup(
  groupId: string,
  role: ApotekRole,
  isPlatformAdmin: boolean,
): boolean {
  if (groupId === "admin") {
    return isPlatformAdmin;
  }
  return ROLE_NAV_GROUPS[role].has(groupId);
}

const GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Mengembalikan true bila tenant masih diizinkan melakukan mutasi tulis.
 * Jika SUSPENDED atau melewati masa tenggang 7 hari setelah endsAt, sistem masuk mode Read-Only.
 */
export function isSubscriptionWriteAllowed(params: {
  status: SubscriptionStatus;
  endsAt: Date | null;
  now?: Date;
}): boolean {
  if (params.status === "SUSPENDED") {
    return false;
  }
  if (params.endsAt) {
    const nowMs = (params.now ?? new Date()).getTime();
    if (nowMs > params.endsAt.getTime() + GRACE_PERIOD_MS) {
      return false;
    }
  }
  return true;
}
