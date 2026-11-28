import "server-only";
import { ContactType, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ContactInput } from "@/lib/validation/contact";
import type { ContactDetail } from "@/server/contacts/dto";
import { getContactDetail } from "@/server/contacts/queries";
import { formatDocumentCode, nextSequence } from "@/server/sequence";

function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

function mapCustomerUniqueError(error: Prisma.PrismaClientKnownRequestError): never {
  const target = Array.isArray(error.meta?.target)
    ? error.meta.target.join(",")
    : String(error.meta?.target ?? "");

  if (target.includes("medicalRecordCode")) {
    throw new AppError(
      409,
      "MEDICAL_RECORD_DUPLICATE",
      "Nomor Rekam Medis (EMR) tersebut sudah digunakan oleh pasien lain.",
    );
  }
  if (target.includes("contactCode")) {
    throw new AppError(
      409,
      "CUSTOMER_CODE_DUPLICATE",
      "Kode Pelanggan (CUS) tersebut sudah digunakan oleh pasien lain.",
    );
  }
  throw error;
}

export async function createContact(
  ctx: ApotekContext,
  input: ContactInput,
): Promise<ContactDetail> {
  if (input.contactType === ContactType.SUPPLIER) {
    const created = await prisma.contact.create({
      data: {
        apotekId: ctx.apotek.id,
        contactType: ContactType.SUPPLIER,
        name: input.name,
        phone: input.phone ?? null,
        email: input.email ?? null,
        address: input.address ?? null,
        nik: input.nik ?? null,
        notes: input.notes ?? null,
        supplierProfile: {
          create: {
            pbfCode: input.supplier.pbfCode ?? null,
            npwp: input.supplier.npwp ?? null,
            personInChargeName: input.supplier.personInChargeName ?? null,
            sipaNumber: input.supplier.sipaNumber ?? null,
            sipaExpiredAt: parseDateOnly(input.supplier.sipaExpiredAt),
            goodPracticeCertificateNumber:
              input.supplier.goodPracticeCertificateNumber ?? null,
            goodPracticeCertificateExpiredAt: parseDateOnly(
              input.supplier.goodPracticeCertificateExpiredAt,
            ),
            businessPermitNumber: input.supplier.businessPermitNumber ?? null,
            businessPermitExpiredAt: parseDateOnly(
              input.supplier.businessPermitExpiredAt,
            ),
            creditPaymentDueInDays: input.supplier.creditPaymentDueInDays,
            minimalOrder: D(input.supplier.minimalOrder),
            returnBeforeExpiredInMonths:
              input.supplier.returnBeforeExpiredInMonths,
          },
        },
      },
      select: { id: true },
    });
    return getContactDetail(ctx, created.id);
  }

  if (input.contactType === ContactType.PHYSICIAN) {
    const created = await prisma.contact.create({
      data: {
        apotekId: ctx.apotek.id,
        contactType: ContactType.PHYSICIAN,
        name: input.name,
        phone: input.phone ?? null,
        email: input.email ?? null,
        address: input.address ?? null,
        nik: input.nik ?? null,
        notes: input.notes ?? null,
        physicianProfile: {
          create: {
            sip: input.physician.sip,
            specialization: input.physician.specialization ?? null,
          },
        },
      },
      select: { id: true },
    });
    return getContactDetail(ctx, created.id);
  }

  // CUSTOMER: auto-generate CUS/EMR atomik dengan retry bila kode otomatis bentrok dengan entri manual lama
  const hasManualCus = Boolean(input.customer.contactCode);
  const hasManualEmr = Boolean(input.customer.medicalRecordCode);
  const maxAttempts = hasManualCus && hasManualEmr ? 1 : 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const createdId = await prisma.$transaction(async (tx) => {
        const contactCode =
          input.customer.contactCode ||
          formatDocumentCode(
            "CUS",
            await nextSequence(tx, ctx.apotek.id, "CUS"),
          );
        const medicalRecordCode =
          input.customer.medicalRecordCode ||
          formatDocumentCode(
            "EMR",
            await nextSequence(tx, ctx.apotek.id, "EMR"),
          );

        const created = await tx.contact.create({
          data: {
            apotekId: ctx.apotek.id,
            contactType: ContactType.CUSTOMER,
            name: input.name,
            phone: input.phone ?? null,
            email: input.email ?? null,
            address: input.address ?? null,
            nik: input.nik ?? null,
            notes: input.notes ?? null,
            customerProfile: {
              create: {
                apotekId: ctx.apotek.id,
                contactCode,
                medicalRecordCode,
                sex: input.customer.sex ?? null,
                birthDate: parseDateOnly(input.customer.birthDate),
                birthPlace: input.customer.birthPlace ?? null,
                occupation: input.customer.occupation ?? null,
                institution: input.customer.institution ?? null,
                province: input.customer.province ?? null,
                regency: input.customer.regency ?? null,
                district: input.customer.district ?? null,
                village: input.customer.village ?? null,
                memberId: input.customer.memberId ?? null,
                membershipCode: input.customer.membershipCode ?? null,
                totalReceivableLimit: D(input.customer.totalReceivableLimit),
              },
            },
          },
          select: { id: true },
        });
        return created.id;
      });
      return getContactDetail(ctx, createdId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        if (attempt < maxAttempts) {
          continue;
        }
        mapCustomerUniqueError(error);
      }
      throw error;
    }
  }

  throw new AppError(500, "CONTACT_CREATE_FAILED", "Gagal membuat pasien.");
}

export async function updateContact(
  ctx: ApotekContext,
  id: string,
  input: ContactInput,
): Promise<ContactDetail> {
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.contact.findFirst({
        where: {
          id,
          apotekId: ctx.apotek.id,
          deletedAt: null,
        },
        include: {
          customerProfile: true,
        },
      });

      if (!existing) {
        throw new AppError(404, "CONTACT_NOT_FOUND", "Kontak tidak ditemukan.");
      }

      if (existing.contactType !== input.contactType) {
        throw new AppError(
          400,
          "CONTACT_TYPE_IMMUTABLE",
          "Tipe kontak tidak dapat diubah setelah dibuat.",
        );
      }

      const baseData = {
        name: input.name,
        phone: input.phone ?? null,
        email: input.email ?? null,
        address: input.address ?? null,
        nik: input.nik ?? null,
        notes: input.notes ?? null,
      };

      if (input.contactType === ContactType.SUPPLIER) {
        await tx.contact.update({
          where: { id },
          data: {
            ...baseData,
            supplierProfile: {
              upsert: {
                create: {
                  pbfCode: input.supplier.pbfCode ?? null,
                  npwp: input.supplier.npwp ?? null,
                  personInChargeName: input.supplier.personInChargeName ?? null,
                  sipaNumber: input.supplier.sipaNumber ?? null,
                  sipaExpiredAt: parseDateOnly(input.supplier.sipaExpiredAt),
                  goodPracticeCertificateNumber:
                    input.supplier.goodPracticeCertificateNumber ?? null,
                  goodPracticeCertificateExpiredAt: parseDateOnly(
                    input.supplier.goodPracticeCertificateExpiredAt,
                  ),
                  businessPermitNumber:
                    input.supplier.businessPermitNumber ?? null,
                  businessPermitExpiredAt: parseDateOnly(
                    input.supplier.businessPermitExpiredAt,
                  ),
                  creditPaymentDueInDays: input.supplier.creditPaymentDueInDays,
                  minimalOrder: D(input.supplier.minimalOrder),
                  returnBeforeExpiredInMonths:
                    input.supplier.returnBeforeExpiredInMonths,
                },
                update: {
                  pbfCode: input.supplier.pbfCode ?? null,
                  npwp: input.supplier.npwp ?? null,
                  personInChargeName: input.supplier.personInChargeName ?? null,
                  sipaNumber: input.supplier.sipaNumber ?? null,
                  sipaExpiredAt: parseDateOnly(input.supplier.sipaExpiredAt),
                  goodPracticeCertificateNumber:
                    input.supplier.goodPracticeCertificateNumber ?? null,
                  goodPracticeCertificateExpiredAt: parseDateOnly(
                    input.supplier.goodPracticeCertificateExpiredAt,
                  ),
                  businessPermitNumber:
                    input.supplier.businessPermitNumber ?? null,
                  businessPermitExpiredAt: parseDateOnly(
                    input.supplier.businessPermitExpiredAt,
                  ),
                  creditPaymentDueInDays: input.supplier.creditPaymentDueInDays,
                  minimalOrder: D(input.supplier.minimalOrder),
                  returnBeforeExpiredInMonths:
                    input.supplier.returnBeforeExpiredInMonths,
                },
              },
            },
          },
        });
        return;
      }

      if (input.contactType === ContactType.PHYSICIAN) {
        await tx.contact.update({
          where: { id },
          data: {
            ...baseData,
            physicianProfile: {
              upsert: {
                create: {
                  sip: input.physician.sip,
                  specialization: input.physician.specialization ?? null,
                },
                update: {
                  sip: input.physician.sip,
                  specialization: input.physician.specialization ?? null,
                },
              },
            },
          },
        });
        return;
      }

      const contactCode =
        input.customer.contactCode ||
        existing.customerProfile?.contactCode ||
        formatDocumentCode("CUS", await nextSequence(tx, ctx.apotek.id, "CUS"));
      const medicalRecordCode =
        input.customer.medicalRecordCode ||
        existing.customerProfile?.medicalRecordCode ||
        formatDocumentCode("EMR", await nextSequence(tx, ctx.apotek.id, "EMR"));

      const customerFields = {
        contactCode,
        medicalRecordCode,
        sex: input.customer.sex ?? null,
        birthDate: parseDateOnly(input.customer.birthDate),
        birthPlace: input.customer.birthPlace ?? null,
        occupation: input.customer.occupation ?? null,
        institution: input.customer.institution ?? null,
        province: input.customer.province ?? null,
        regency: input.customer.regency ?? null,
        district: input.customer.district ?? null,
        village: input.customer.village ?? null,
        memberId: input.customer.memberId ?? null,
        membershipCode: input.customer.membershipCode ?? null,
        totalReceivableLimit: D(input.customer.totalReceivableLimit),
      };

      await tx.contact.update({
        where: { id },
        data: {
          ...baseData,
          customerProfile: {
            upsert: {
              create: {
                apotekId: ctx.apotek.id,
                ...customerFields,
              },
              update: customerFields,
            },
          },
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      mapCustomerUniqueError(error);
    }
    throw error;
  }

  return getContactDetail(ctx, id);
}

export async function softDeleteContact(
  ctx: ApotekContext,
  id: string,
): Promise<void> {
  const existing = await prisma.contact.findFirst({
    where: {
      id,
      apotekId: ctx.apotek.id,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, "CONTACT_NOT_FOUND", "Kontak tidak ditemukan.");
  }

  await prisma.contact.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}
