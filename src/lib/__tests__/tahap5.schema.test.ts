import { describe, expect, it } from "vitest";
import {
  customerCategorySchema,
  rackLocationSchema,
  taxSchema,
  unitCatalogSchema,
  warehouseSchema,
} from "@/lib/validation/master";
import {
  apotekProfileUpdateSchema,
  cashierSessionCloseSchema,
  cashierSessionOpenSchema,
} from "@/lib/validation/settings";

describe("Tahap 5 Validation Schemas", () => {
  it("validasi apotekProfileUpdateSchema untuk profil dan konfigurasi", () => {
    const valid = apotekProfileUpdateSchema.parse({
      apotekName: "Apotek Sehat Sentosa",
      email: "",
      siaExpiredAt: "2028-12-31",
      apjSipaExpiredAt: "",
      enablePkp: true,
      saleCodePrefix: "inv",
      receiptPaperSize: "58mm",
    });

    expect(valid.apotekName).toBe("Apotek Sehat Sentosa");
    expect(valid.email).toBeNull();
    expect(valid.apjSipaExpiredAt).toBeNull();
    expect(valid.saleCodePrefix).toBe("INV");
    expect(valid.receiptPaperSize).toBe("58mm");
  });

  it("menolak email atau tanggal tidak valid pada profil apotek", () => {
    expect(() =>
      apotekProfileUpdateSchema.parse({ email: "bukan-email" }),
    ).toThrow();
    expect(() =>
      apotekProfileUpdateSchema.parse({ siaExpiredAt: "31-12-2028" }),
    ).toThrow();
  });

  it("validasi buka & tutup sesi kasir memakai nominal zMoney", () => {
    const open = cashierSessionOpenSchema.parse({
      openingCash: "250000.00",
      notes: "Modal pagi",
    });
    expect(open.openingCash).toBe("250000.00");

    const close = cashierSessionCloseSchema.parse({
      closingCashActual: "1250000.50",
      notes: "",
    });
    expect(close.closingCashActual).toBe("1250000.50");
    expect(close.notes).toBeNull();

    expect(() =>
      cashierSessionOpenSchema.parse({ openingCash: "-100" }),
    ).toThrow();
  });

  it("validasi master pajak, kategori pelanggan, gudang, rak, dan satuan", () => {
    const tax = taxSchema.parse({
      code: "PPN11",
      label: "PPN 11%",
      percentage: "11.00",
      isActive: true,
    });
    expect(tax.code).toBe("ppn11");

    expect(() =>
      taxSchema.parse({ code: "ppn", label: "Over", percentage: "105" }),
    ).toThrow();

    const custCat = customerCategorySchema.parse({
      code: "vip",
      name: "Member VIP",
      defaultDiscountPercent: "10.00",
    });
    expect(custCat.code).toBe("VIP");

    const wh = warehouseSchema.parse({
      code: "GDG-2",
      name: "Gudang Belakang",
      isDefault: false,
    });
    expect(wh.name).toBe("Gudang Belakang");

    const rack = rackLocationSchema.parse({
      warehouseId: "wh-1",
      name: "Rak Sirup",
    });
    expect(rack.name).toBe("Rak Sirup");

    const unit = unitCatalogSchema.parse({ label: "Botol" });
    expect(unit.isActive).toBe(true);
  });
});
