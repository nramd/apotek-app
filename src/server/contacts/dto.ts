import type { ContactType, Sex } from "@prisma/client";

export type SupplierProfileDto = {
  pbfCode: string | null;
  npwp: string | null;
  personInChargeName: string | null;
  sipaNumber: string | null;
  sipaExpiredAt: string | null;
  goodPracticeCertificateNumber: string | null;
  goodPracticeCertificateExpiredAt: string | null;
  businessPermitNumber: string | null;
  businessPermitExpiredAt: string | null;
  creditPaymentDueInDays: number;
  minimalOrder: string;
  returnBeforeExpiredInMonths: number;
};

export type CustomerProfileDto = {
  contactCode: string;
  medicalRecordCode: string;
  sex: Sex | null;
  birthDate: string | null;
  birthPlace: string | null;
  occupation: string | null;
  institution: string | null;
  province: string | null;
  regency: string | null;
  district: string | null;
  village: string | null;
  memberId: string | null;
  membershipCode: string | null;
  totalReceivableLimit: string;
};

export type PhysicianProfileDto = {
  sip: string;
  specialization: string | null;
};

export type ContactDetail = {
  id: string;
  contactType: ContactType;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  nik: string | null;
  notes: string | null;
  supplier: SupplierProfileDto | null;
  customer: CustomerProfileDto | null;
  physician: PhysicianProfileDto | null;
};

export type ContactListItem = ContactDetail;
