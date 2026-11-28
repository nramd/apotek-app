import "server-only";
import { ContactType, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import type { PageMeta } from "@/lib/api/response";
import { prisma } from "@/lib/prisma";
import type { ContactListQuery } from "@/lib/validation/contact";
import type { ContactDetail, ContactListItem } from "@/server/contacts/dto";

const contactInclude = {
  supplierProfile: true,
  customerProfile: true,
  physicianProfile: true,
} as const;

type ContactWithProfiles = Prisma.ContactGetPayload<{
  include: typeof contactInclude;
}>;

function toDateOnlyString(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

export function mapContactToDto(c: ContactWithProfiles): ContactDetail {
  return {
    id: c.id,
    contactType: c.contactType,
    name: c.name,
    phone: c.phone,
    email: c.email,
    address: c.address,
    nik: c.nik,
    notes: c.notes,
    supplier: c.supplierProfile
      ? {
          pbfCode: c.supplierProfile.pbfCode,
          npwp: c.supplierProfile.npwp,
          personInChargeName: c.supplierProfile.personInChargeName,
          sipaNumber: c.supplierProfile.sipaNumber,
          sipaExpiredAt: toDateOnlyString(c.supplierProfile.sipaExpiredAt),
          goodPracticeCertificateNumber:
            c.supplierProfile.goodPracticeCertificateNumber,
          goodPracticeCertificateExpiredAt: toDateOnlyString(
            c.supplierProfile.goodPracticeCertificateExpiredAt,
          ),
          businessPermitNumber: c.supplierProfile.businessPermitNumber,
          businessPermitExpiredAt: toDateOnlyString(
            c.supplierProfile.businessPermitExpiredAt,
          ),
          creditPaymentDueInDays: c.supplierProfile.creditPaymentDueInDays,
          minimalOrder: c.supplierProfile.minimalOrder.toFixed(2),
          returnBeforeExpiredInMonths:
            c.supplierProfile.returnBeforeExpiredInMonths,
        }
      : null,
    customer: c.customerProfile
      ? {
          contactCode: c.customerProfile.contactCode,
          medicalRecordCode: c.customerProfile.medicalRecordCode,
          sex: c.customerProfile.sex,
          birthDate: toDateOnlyString(c.customerProfile.birthDate),
          birthPlace: c.customerProfile.birthPlace,
          occupation: c.customerProfile.occupation,
          institution: c.customerProfile.institution,
          province: c.customerProfile.province,
          regency: c.customerProfile.regency,
          district: c.customerProfile.district,
          village: c.customerProfile.village,
          memberId: c.customerProfile.memberId,
          membershipCode: c.customerProfile.membershipCode,
          totalReceivableLimit: c.customerProfile.totalReceivableLimit.toFixed(2),
        }
      : null,
    physician: c.physicianProfile
      ? {
          sip: c.physicianProfile.sip,
          specialization: c.physicianProfile.specialization,
        }
      : null,
  };
}

function buildSearchCondition(
  type: ContactType,
  q: string,
): Prisma.ContactWhereInput {
  const common: Prisma.ContactWhereInput[] = [
    { name: { contains: q, mode: "insensitive" } },
    { phone: { contains: q, mode: "insensitive" } },
  ];

  if (type === ContactType.SUPPLIER) {
    return {
      OR: [
        ...common,
        { supplierProfile: { is: { pbfCode: { contains: q, mode: "insensitive" } } } },
        { supplierProfile: { is: { npwp: { contains: q, mode: "insensitive" } } } },
      ],
    };
  }

  if (type === ContactType.CUSTOMER) {
    return {
      OR: [
        ...common,
        { customerProfile: { is: { contactCode: { contains: q, mode: "insensitive" } } } },
        { customerProfile: { is: { medicalRecordCode: { contains: q, mode: "insensitive" } } } },
        { customerProfile: { is: { memberId: { contains: q, mode: "insensitive" } } } },
      ],
    };
  }

  return {
    OR: [
      ...common,
      { physicianProfile: { is: { sip: { contains: q, mode: "insensitive" } } } },
      { physicianProfile: { is: { specialization: { contains: q, mode: "insensitive" } } } },
    ],
  };
}

export async function listContacts(
  ctx: ApotekContext,
  query: ContactListQuery,
): Promise<{ items: ContactListItem[]; meta: PageMeta }> {
  const where: Prisma.ContactWhereInput = {
    apotekId: ctx.apotek.id,
    contactType: query.type,
    deletedAt: null,
    ...(query.q ? buildSearchCondition(query.type, query.q) : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [total, rows] = await prisma.$transaction([
    prisma.contact.count({ where }),
    prisma.contact.findMany({
      where,
      orderBy: { name: "asc" },
      skip,
      take: query.pageSize,
      include: contactInclude,
    }),
  ]);

  return {
    items: rows.map(mapContactToDto),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getContactDetail(
  ctx: ApotekContext,
  id: string,
): Promise<ContactDetail> {
  const contact = await prisma.contact.findFirst({
    where: {
      id,
      apotekId: ctx.apotek.id,
      deletedAt: null,
    },
    include: contactInclude,
  });

  if (!contact) {
    throw new AppError(404, "CONTACT_NOT_FOUND", "Kontak tidak ditemukan.");
  }

  return mapContactToDto(contact);
}
