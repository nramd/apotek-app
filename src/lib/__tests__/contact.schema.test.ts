import { ContactType, Sex } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { contactInput } from "@/lib/validation/contact";

describe("contactInput Zod schema", () => {
  it("menormalisasi NPWP bertanda baca untuk supplier", () => {
    const parsed = contactInput.parse({
      contactType: ContactType.SUPPLIER,
      name: "PT Kimia Farma Trading",
      phone: "081234567890",
      supplier: {
        pbfCode: "PBF-001",
        npwp: "01.234.567.8-901.000",
        creditPaymentDueInDays: 30,
        minimalOrder: "500000.00",
        returnBeforeExpiredInMonths: 3,
      },
    });
    expect(parsed.contactType).toBe(ContactType.SUPPLIER);
    if (parsed.contactType === ContactType.SUPPLIER) {
      expect(parsed.supplier.npwp).toBe("012345678901000");
    }
  });

  it("menerima pasien tanpa kode manual (auto-generate) dan menolak NIK bukan 16 digit", () => {
    const validCustomer = contactInput.safeParse({
      contactType: ContactType.CUSTOMER,
      name: "Budi Santoso",
      nik: "3503112311040001",
      customer: {
        contactCode: "",
        medicalRecordCode: "",
        sex: Sex.L,
        birthDate: "2004-11-23",
      },
    });
    expect(validCustomer.success).toBe(true);

    const badNik = contactInput.safeParse({
      contactType: ContactType.CUSTOMER,
      name: "Budi Santoso",
      nik: "12345",
      customer: {},
    });
    expect(badNik.success).toBe(false);
  });

  it("mewajibkan nomor SIP untuk dokter", () => {
    const missingSip = contactInput.safeParse({
      contactType: ContactType.PHYSICIAN,
      name: "dr. Doni",
      physician: { sip: "" },
    });
    expect(missingSip.success).toBe(false);

    const validDoctor = contactInput.safeParse({
      contactType: ContactType.PHYSICIAN,
      name: "dr. Doni",
      physician: { sip: "348768726183", specialization: "Umum" },
    });
    expect(validDoctor.success).toBe(true);
  });
});
