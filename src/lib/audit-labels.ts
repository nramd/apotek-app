import type { AuditAction } from "@prisma/client";

export type AuditBadgeTone =
  | "slate"
  | "emerald"
  | "sky"
  | "amber"
  | "rose"
  | "purple";

export type AuditActionMeta = {
  label: string;
  tone: AuditBadgeTone;
  isCritical: boolean;
};

export const AUDIT_ACTION_META: Record<AuditAction, AuditActionMeta> = {
  AUTH_LOGIN: { label: "Login Pengguna", tone: "sky", isCritical: false },
  AUTH_LOGIN_FAILED: {
    label: "Login Gagal",
    tone: "rose",
    isCritical: true,
  },
  AUTH_LOGOUT: { label: "Logout Pengguna", tone: "slate", isCritical: false },
  AUTH_PASSWORD_CHANGE: {
    label: "Ubah Password Mandiri",
    tone: "sky",
    isCritical: false,
  },
  SALE_VOID: { label: "Void Struk Penjualan", tone: "rose", isCritical: true },
  PURCHASE_VOID: {
    label: "Void Faktur Pembelian",
    tone: "rose",
    isCritical: true,
  },
  PRICING_BULK_UPDATE: {
    label: "Update Harga Massal",
    tone: "amber",
    isCritical: true,
  },
  STOCK_ADJUSTMENT: {
    label: "Penyesuaian Stok",
    tone: "amber",
    isCritical: true,
  },
  EXPIRED_DISPOSAL: {
    label: "Pemusnahan Barang ED",
    tone: "rose",
    isCritical: true,
  },
  STAFF_CREATE: { label: "Tambah Akun Staf", tone: "emerald", isCritical: false },
  STAFF_UPDATE: {
    label: "Ubah Role / Status Staf",
    tone: "purple",
    isCritical: true,
  },
  TENANT_CREATE: {
    label: "Onboarding Tenant Baru",
    tone: "emerald",
    isCritical: false,
  },
  TENANT_UPDATE: {
    label: "Ubah Langganan Tenant",
    tone: "purple",
    isCritical: true,
  },
};

export function getAuditActionMeta(action: AuditAction): AuditActionMeta {
  return AUDIT_ACTION_META[action];
}
