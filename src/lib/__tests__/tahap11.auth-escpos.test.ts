import { ApotekRole, PaymentChannelId, SubscriptionStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  generateSessionToken,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/password";
import {
  canAccessNavGroup,
  hasRolePermission,
  isSubscriptionWriteAllowed,
} from "@/lib/auth/permissions";
import {
  buildEscPosReceiptBytes,
  buildEscPosReceiptText,
} from "@/lib/escpos-receipt";
import {
  loginSchema,
  staffCreateSchema,
  tenantCreateSchema,
} from "@/lib/validation/auth";
import type { SaleInvoiceDetail } from "@/server/selling/dto";
import type { ApotekSettingsDto } from "@/server/settings/queries";

describe("Tahap 11 — Auth, RBAC, Subscription & Thermal 58mm ESC/POS", () => {
  it("melakukan hashing scrypt & verifikasi token sesi secara aman", () => {
    const hashed = hashPassword("Apotek123!");
    expect(hashed.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("Apotek123!", hashed)).toBe(true);
    expect(verifyPassword("Salah123!", hashed)).toBe(false);

    const tok = generateSessionToken();
    expect(tok.rawToken.length).toBeGreaterThan(20);
    expect(tok.tokenHash).toHaveLength(64);
  });

  it("menegakkan RBAC untuk OWNER, APOTEKER, dan KASIR", () => {
    expect(hasRolePermission(ApotekRole.OWNER, "FINANCE_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.OWNER, "USERS_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.APOTEKER, "SALE_VOID")).toBe(true);
    expect(hasRolePermission(ApotekRole.APOTEKER, "FINANCE_MANAGE")).toBe(false);
    expect(hasRolePermission(ApotekRole.KASIR, "POS_OPERATE")).toBe(true);
    expect(hasRolePermission(ApotekRole.KASIR, "SALE_VOID")).toBe(false);

    expect(canAccessNavGroup("keuangan", ApotekRole.KASIR, false)).toBe(false);
    expect(canAccessNavGroup("admin", ApotekRole.OWNER, false)).toBe(false);
    expect(canAccessNavGroup("admin", ApotekRole.OWNER, true)).toBe(true);
  });

  it("mengevaluasi status & grace period 7 hari subscription", () => {
    const now = new Date("2026-12-10T10:00:00Z");
    expect(
      isSubscriptionWriteAllowed({
        status: SubscriptionStatus.SUSPENDED,
        endsAt: null,
        now,
      }),
    ).toBe(false);
    // Berakhir 3 hari lalu -> masih masuk masa tenggang 7 hari
    expect(
      isSubscriptionWriteAllowed({
        status: SubscriptionStatus.ACTIVE,
        endsAt: new Date("2026-12-07T00:00:00Z"),
        now,
      }),
    ).toBe(true);
    // Berakhir 10 hari lalu -> masuk mode read-only
    expect(
      isSubscriptionWriteAllowed({
        status: SubscriptionStatus.PAST_DUE,
        endsAt: new Date("2026-11-30T00:00:00Z"),
        now,
      }),
    ).toBe(false);
  });

  it("menghasilkan struk ESC/POS 32-kolom untuk Iware C58XS tanpa melampaui lebar 32 karakter", () => {
    const sale: SaleInvoiceDetail = {
      id: "sale-1",
      sysInvoiceCode: "SIN-261201-001",
      accessCode: "4821",
      extInvoiceCode: null,
      warehouseName: "Gudang Utama",
      sessionCode: "B261201-01",
      customerId: null,
      customerName: "Pasien Uji Panjang Sekali Namanya",
      physicianId: null,
      physicianName: null,
      priceDiscount: "0.00",
      priceDiscountPoint: "0.00",
      additionalCost: "0.00",
      roundingCost: "0.00",
      priceShipping: "0.00",
      priceEmbalase: "0.00",
      priceService: "0.00",
      voucherCode: "SEHAT10",
      voucherDiscount: "2000.00",
      grandTotal: "18000.00",
      totalPayment: "20000.00",
      changeAmount: "2000.00",
      totalCogs: "10000.0000",
      grossProfit: "8000.00",
      notes: null,
      userCreatedAt: "2026-12-01T14:00:00.000Z",
      isVoided: false,
      voidedAt: null,
      voidedNotes: null,
      items: [
        {
          id: "it-1",
          productId: "p-1",
          productName: "Paracetamol Forte Extra Tablet 500mg Strip Isi 10",
          sku: "PCM-500",
          packagingUnitLabel: "Strip",
          qty: "4.0000",
          baseQty: "4.0000",
          priceSell: "5000.00",
          priceSellPerPackage: "5000.00",
          subtotalDiscount: "0.00",
          subtotal: "20000.00",
          cogsTotal: "10000.0000",
          notes: null,
        },
      ],
      payments: [
        {
          id: "pay-1",
          channelId: PaymentChannelId.QRIS,
          label: "QRIS",
          amount: "20000.00",
          paymentDueDate: null,
          qrisRef: "QRIS-998877",
        },
      ],
      mutations: [],
      ledgerEntries: [],
    };

    const settings = {
      apotekId: "a1",
      apotekCode: "APT-001",
      apotekName: "Apotek Sehat Nusantara",
      timezone: "+07:00",
      phone: "08123456789",
      email: null,
      address: "Jl. Sudirman No. 12 Jakarta",
      province: null,
      regency: null,
      district: null,
      village: null,
      postalCode: null,
      operatingHours: null,
      npwp: null,
      nib: null,
      siaNumber: "SIA-001",
      siaExpiredAt: null,
      ownerName: null,
      ownerPhone: null,
      apjName: null,
      apjPhone: null,
      apjStraNumber: null,
      apjSipaNumber: null,
      apjSipaExpiredAt: null,
      apingName: null,
      apingSipaNumber: null,
      bankName: null,
      bankBranch: null,
      bankAccountName: null,
      bankAccountNumber: null,
      enablePkp: false,
      hideVoidedByDefault: true,
      closingBookDate: null,
      saleCodePrefix: "SIN",
      purchaseCodePrefix: "PIN",
      receiptHeader: "Layanan Ramah & Terpercaya",
      receiptFooter: "Semoga Lekas Sembuh",
      receiptPaperSize: "58mm",
      etiquetteFooter: null,
    } satisfies ApotekSettingsDto;

    const text = buildEscPosReceiptText(sale, settings, 32);
    const lines = text.split("\n");
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
    expect(text).toContain("QRIS-998877");
    expect(text).toContain("Voucher SEHAT10");

    const bytes = buildEscPosReceiptBytes(sale, settings, 32);
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
    expect(bytes[bytes.length - 4]).toBe(0x1d);
    expect(bytes[bytes.length - 3]).toBe(0x56);
  });

  it("memvalidasi skema login, tambah staf & buat tenant", () => {
    expect(
      loginSchema.safeParse({ email: "admin@apotek.local", password: "Apotek123!" })
        .success,
    ).toBe(true);
    expect(
      staffCreateSchema.safeParse({
        email: "baru@apotek.local",
        fullName: "Kasir Dua",
        password: "Password123!",
        role: ApotekRole.KASIR,
      }).success,
    ).toBe(true);
    expect(
      tenantCreateSchema.safeParse({
        code: "APT-002",
        name: "Apotek Cabang Dua",
        ownerEmail: "owner2@apotek.local",
        ownerName: "Owner Dua",
        ownerPassword: "Password123!",
      }).success,
    ).toBe(true);
  });
});
