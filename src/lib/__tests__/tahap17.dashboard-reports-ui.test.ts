import { describe, expect, it } from "vitest";
import { getReportPeriodPresets } from "@/lib/pharmacy-semantics";

describe("Tahap 17 — Preset Rentang Tanggal Dashboard & Laporan", () => {
  it("menghasilkan preset Hari Ini, 7 Hari, Bulan Ini, dan 30 Hari yang presisi secara kalender", () => {
    const presets = getReportPeriodPresets("2026-12-03");
    expect(presets).toEqual([
      { id: "today", label: "Hari Ini", from: "2026-12-03", to: "2026-12-03" },
      { id: "7d", label: "7 Hari", from: "2026-11-27", to: "2026-12-03" },
      { id: "month", label: "Bulan Ini", from: "2026-12-01", to: "2026-12-03" },
      { id: "30d", label: "30 Hari", from: "2026-11-04", to: "2026-12-03" },
    ]);
  });
});
