import { ContactType, Sex } from "@prisma/client";
import { z } from "zod";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zPagination,
  zPhone,
} from "@/lib/validation/common";

function notInFuture(dateStr: string | null | undefined): boolean {
  if (!dateStr) return true;
  const todayStr = new Date().toISOString().slice(0, 10);
  return dateStr <= todayStr;
}

const contactBaseFields = {
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(150),
  phone: z
    .union([zPhone, z.literal("")])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  email: z
    .union([z.email("Format email tidak valid"), z.literal("")])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  address: zOptionalText(500),
  nik: z
    .union([z.string().trim().regex(/^\d{16}$/, "NIK harus 16 digit"), z.literal("")])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  notes: zOptionalText(500),
};

export const supplierProfileInput = z.object({
  pbfCode: zOptionalText(40),
  npwp: z
    .string()
    .trim()
    .transform((v) => v.replace(/[.\-\s]/g, ""))
    .pipe(z.string().regex(/^(\d{15}|\d{16})?$/, "NPWP harus 15 atau 16 digit"))
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  personInChargeName: zOptionalText(100),
  sipaNumber: zOptionalText(60),
  sipaExpiredAt: zDateOnly.nullable().optional(),
  goodPracticeCertificateNumber: zOptionalText(60),
  goodPracticeCertificateExpiredAt: zDateOnly.nullable().optional(),
  businessPermitNumber: zOptionalText(60),
  businessPermitExpiredAt: zDateOnly.nullable().optional(),
  creditPaymentDueInDays: z.number().int().min(0).max(365).default(0),
  minimalOrder: zMoney.default("0"),
  returnBeforeExpiredInMonths: z.number().int().min(0).max(60).default(0),
});

export const customerProfileInput = z.object({
  contactCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(CUS\d{6})?$/, "Format kode kontak harus CUS000001")
    .default(""),
  medicalRecordCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(EMR\d{6})?$/, "Format kode rekam medis harus EMR000001")
    .default(""),
  sex: z.enum(Sex).nullable().optional(),
  birthDate: zDateOnly
    .nullable()
    .optional()
    .refine(notInFuture, "Tanggal lahir tidak boleh di masa depan"),
  birthPlace: zOptionalText(60),
  occupation: zOptionalText(60),
  institution: zOptionalText(100),
  province: zOptionalText(60),
  regency: zOptionalText(60),
  district: zOptionalText(60),
  village: zOptionalText(60),
  memberId: zOptionalText(40),
  membershipCode: zOptionalText(30),
  totalReceivableLimit: zMoney.default("0"),
});

export const physicianProfileInput = z.object({
  sip: z.string().trim().min(3, "Nomor SIP dokter wajib diisi").max(60),
  specialization: zOptionalText(80),
});

export const supplierContactInput = z.object({
  contactType: z.literal(ContactType.SUPPLIER),
  ...contactBaseFields,
  supplier: supplierProfileInput,
});

export const customerContactInput = z.object({
  contactType: z.literal(ContactType.CUSTOMER),
  ...contactBaseFields,
  customer: customerProfileInput,
});

export const physicianContactInput = z.object({
  contactType: z.literal(ContactType.PHYSICIAN),
  ...contactBaseFields,
  physician: physicianProfileInput,
});

export const contactInput = z.discriminatedUnion("contactType", [
  supplierContactInput,
  customerContactInput,
  physicianContactInput,
]);

export const contactListQuery = zPagination.extend({
  type: z.enum(ContactType),
  q: z.string().trim().max(100).optional(),
});

export type SupplierContactFormValues = z.input<typeof supplierContactInput>;
export type CustomerContactFormValues = z.input<typeof customerContactInput>;
export type PhysicianContactFormValues = z.input<typeof physicianContactInput>;
export type ContactInput = z.output<typeof contactInput>;
export type ContactListQuery = z.output<typeof contactListQuery>;
