import "server-only";
import type { ApotekContext } from "@/lib/apotek-context";
import { prisma } from "@/lib/prisma";

export type ApotekSettingsDto = {
  apotekId: string;
  apotekCode: string;
  apotekName: string;
  timezone: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  province: string | null;
  regency: string | null;
  district: string | null;
  village: string | null;
  postalCode: string | null;
  operatingHours: string | null;
  npwp: string | null;
  nib: string | null;
  siaNumber: string | null;
  siaExpiredAt: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  apjName: string | null;
  apjPhone: string | null;
  apjStraNumber: string | null;
  apjSipaNumber: string | null;
  apjSipaExpiredAt: string | null;
  apingName: string | null;
  apingSipaNumber: string | null;
  bankName: string | null;
  bankBranch: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  enablePkp: boolean;
  hideVoidedByDefault: boolean;
  closingBookDate: string | null;
  saleCodePrefix: string;
  purchaseCodePrefix: string;
  receiptHeader: string | null;
  receiptFooter: string | null;
  receiptPaperSize: "58mm" | "80mm";
  etiquetteFooter: string | null;
};

function toDateStr(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export async function getApotekSettings(
  ctx: ApotekContext,
): Promise<ApotekSettingsDto> {
  const row = await prisma.apotek.findUniqueOrThrow({
    where: { id: ctx.apotek.id },
    include: { profile: true },
  });

  const p = row.profile;
  return {
    apotekId: row.id,
    apotekCode: row.code,
    apotekName: row.name,
    timezone: row.timezone,
    phone: p?.phone ?? null,
    email: p?.email ?? null,
    address: p?.address ?? null,
    province: p?.province ?? null,
    regency: p?.regency ?? null,
    district: p?.district ?? null,
    village: p?.village ?? null,
    postalCode: p?.postalCode ?? null,
    operatingHours: p?.operatingHours ?? null,
    npwp: p?.npwp ?? null,
    nib: p?.nib ?? null,
    siaNumber: p?.siaNumber ?? null,
    siaExpiredAt: toDateStr(p?.siaExpiredAt),
    ownerName: p?.ownerName ?? null,
    ownerPhone: p?.ownerPhone ?? null,
    apjName: p?.apjName ?? null,
    apjPhone: p?.apjPhone ?? null,
    apjStraNumber: p?.apjStraNumber ?? null,
    apjSipaNumber: p?.apjSipaNumber ?? null,
    apjSipaExpiredAt: toDateStr(p?.apjSipaExpiredAt),
    apingName: p?.apingName ?? null,
    apingSipaNumber: p?.apingSipaNumber ?? null,
    bankName: p?.bankName ?? null,
    bankBranch: p?.bankBranch ?? null,
    bankAccountName: p?.bankAccountName ?? null,
    bankAccountNumber: p?.bankAccountNumber ?? null,
    enablePkp: p?.enablePkp ?? false,
    hideVoidedByDefault: p?.hideVoidedByDefault ?? false,
    closingBookDate: toDateStr(p?.closingBookDate),
    saleCodePrefix: p?.saleCodePrefix ?? "SIN",
    purchaseCodePrefix: p?.purchaseCodePrefix ?? "PIN",
    receiptHeader: p?.receiptHeader ?? null,
    receiptFooter: p?.receiptFooter ?? null,
    receiptPaperSize: p?.receiptPaperSize === "58mm" ? "58mm" : "80mm",
    etiquetteFooter: p?.etiquetteFooter ?? null,
  };
}
