import { describe, expect, it } from "vitest";
import {
  computeMarginPercent,
  getMutationTypeMeta,
  getPurchaseOrderTypeTone,
} from "@/lib/pharmacy-semantics";

describe("Tahap 16 — Semantik Kartu Stok, Margin & Pengadaan PBF", () => {
  it("memetakan jenis mutasi stok ke label bahasa Indonesia dan tone semantik yang tepat", () => {
    expect(getMutationTypeMeta("PURCHASE_IN")).toEqual({
      label: "Masuk Faktur PBF",
      tone: "emerald",
    });
    expect(getMutationTypeMeta("SALE_OUT")).toEqual({
      label: "Keluar Penjualan",
      tone: "sky",
    });
    expect(getMutationTypeMeta("EXPIRED_DISPOSAL")).toEqual({
      label: "Pemusnahan ED",
      tone: "rose",
    });
    expect(getMutationTypeMeta("UNKNOWN_EVENT")).toEqual({
      label: "UNKNOWN_EVENT",
      tone: "slate",
    });
  });

  it("menghitung margin persen terhadap HNA secara eksak menggunakan Decimal dan menjaga guard nol/null", () => {
    expect(computeMarginPercent("1000.00", "1250.00")).toBe("25.0");
    expect(computeMarginPercent("1500.00", "1950.00")).toBe("30.0");
    expect(computeMarginPercent("0", "2500.00")).toBeNull();
    expect(computeMarginPercent("1000.00", null)).toBeNull();
    expect(computeMarginPercent("1000.00", "0")).toBeNull();
  });

  it("membedakan tone lencana SP Narkotika vs Psikotropika vs Prekursor vs Reguler", () => {
    expect(getPurchaseOrderTypeTone("NARKOTIKA")).toBe("crimson");
    expect(getPurchaseOrderTypeTone("PSIKOTROPIKA")).toBe("purple");
    expect(getPurchaseOrderTypeTone("NARKOTIKA")).not.toBe(
      getPurchaseOrderTypeTone("PSIKOTROPIKA"),
    );
    expect(getPurchaseOrderTypeTone("PREKURSOR")).toBe("amber");
    expect(getPurchaseOrderTypeTone("OOT")).toBe("rose");
    expect(getPurchaseOrderTypeTone("REGULER")).toBe("slate");
  });
});
