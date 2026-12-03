import { DrugClassification } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  DRUG_CLASS_SEMANTICS,
  formatPhysicianName,
  getExpiryUrgency,
  getStockUrgency,
} from "@/lib/pharmacy-semantics";

describe("Tahap 15 — Semantik Farmasi & POS FEFO", () => {
  it("membedakan tingkat kedaluwarsa secara konsisten terhadap tanggal hari ini", () => {
    const today = "2026-12-03";
    expect(getExpiryUrgency("2026-12-01", today).level).toBe("EXPIRED");
    expect(getExpiryUrgency("2026-12-03", today).level).toBe("EXPIRED");
    expect(getExpiryUrgency("2026-12-20", today).level).toBe("CRITICAL");
    expect(getExpiryUrgency("2027-02-15", today).level).toBe("WARNING");
    expect(getExpiryUrgency("2028-11-28", today).level).toBe("SAFE");
    expect(getExpiryUrgency(null, today).level).toBe("NONE");
  });

  it("menentukan status stok Habis, Menipis, dan Tersedia", () => {
    expect(getStockUrgency("0", 5)).toMatchObject({
      level: "OUT",
      label: "Habis",
      tone: "rose",
    });
    expect(getStockUrgency("4.0000", 5)).toMatchObject({
      level: "LOW",
      label: "Menipis",
      tone: "amber",
    });
    expect(getStockUrgency("25", 5)).toMatchObject({
      level: "OK",
      label: "Tersedia",
      tone: "emerald",
    });
  });

  it("membedakan lencana NARKOTIKA dari PSIKOTROPIKA dan menormalisasi prefiks dr.", () => {
    expect(DRUG_CLASS_SEMANTICS[DrugClassification.NARKOTIKA].tone).not.toBe(
      DRUG_CLASS_SEMANTICS[DrugClassification.PSIKOTROPIKA].tone,
    );
    expect(formatPhysicianName("dr. Ahmad Fauzi")).toBe("dr. Ahmad Fauzi");
    expect(formatPhysicianName("dr. dr. Smoke 82712")).toBe("dr. Smoke 82712");
    expect(formatPhysicianName("Budi Santoso")).toBe("dr. Budi Santoso");
  });
});
