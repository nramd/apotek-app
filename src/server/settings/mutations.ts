import "server-only";
import type { Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { prisma } from "@/lib/prisma";
import type { ApotekProfileUpdateInput } from "@/lib/validation/settings";
import { getApotekSettings, type ApotekSettingsDto } from "./queries";

function parseOptionalDate(val: string | null | undefined): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  return new Date(`${val}T00:00:00.000Z`);
}

function pickDefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

export async function updateApotekSettings(
  ctx: ApotekContext,
  input: ApotekProfileUpdateInput,
): Promise<ApotekSettingsDto> {
  await prisma.$transaction(async (tx) => {
    if (input.apotekName !== undefined || input.timezone !== undefined) {
      await tx.apotek.update({
        where: { id: ctx.apotek.id },
        data: {
          ...(input.apotekName !== undefined ? { name: input.apotekName } : {}),
          ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        },
      });
    }

    const profileFields = pickDefined({
      phone: input.phone,
      email: input.email,
      address: input.address,
      province: input.province,
      regency: input.regency,
      district: input.district,
      village: input.village,
      postalCode: input.postalCode,
      operatingHours: input.operatingHours,
      npwp: input.npwp,
      nib: input.nib,
      siaNumber: input.siaNumber,
      siaExpiredAt: parseOptionalDate(input.siaExpiredAt),
      ownerName: input.ownerName,
      ownerPhone: input.ownerPhone,
      apjName: input.apjName,
      apjPhone: input.apjPhone,
      apjStraNumber: input.apjStraNumber,
      apjSipaNumber: input.apjSipaNumber,
      apjSipaExpiredAt: parseOptionalDate(input.apjSipaExpiredAt),
      apingName: input.apingName,
      apingSipaNumber: input.apingSipaNumber,
      bankName: input.bankName,
      bankBranch: input.bankBranch,
      bankAccountName: input.bankAccountName,
      bankAccountNumber: input.bankAccountNumber,
      enablePkp: input.enablePkp,
      hideVoidedByDefault: input.hideVoidedByDefault,
      closingBookDate: parseOptionalDate(input.closingBookDate),
      saleCodePrefix: input.saleCodePrefix,
      purchaseCodePrefix: input.purchaseCodePrefix,
      receiptHeader: input.receiptHeader,
      receiptFooter: input.receiptFooter,
      receiptPaperSize: input.receiptPaperSize,
      etiquetteFooter: input.etiquetteFooter,
    });

    await tx.apotekProfile.upsert({
      where: { apotekId: ctx.apotek.id },
      update: profileFields as Prisma.ApotekProfileUpdateInput,
      create: {
        apotekId: ctx.apotek.id,
        ...(profileFields as Omit<Prisma.ApotekProfileUncheckedCreateInput, "apotekId">),
      },
    });
  });

  return getApotekSettings(ctx);
}
