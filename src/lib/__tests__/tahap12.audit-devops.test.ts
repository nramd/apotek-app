import { AuditAction } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { AUDIT_ACTION_META, getAuditActionMeta } from "@/lib/audit-labels";

describe("Tahap 12 — Audit Trail Labels & DevOps Metadata", () => {
  it("menyediakan metadata label dan tone valid untuk setiap enum AuditAction", () => {
    const allowedTones = new Set([
      "slate",
      "emerald",
      "sky",
      "amber",
      "rose",
      "purple",
    ]);

    for (const action of Object.values(AuditAction)) {
      const meta = getAuditActionMeta(action);
      expect(meta).toBeDefined();
      expect(meta.label.length).toBeGreaterThan(3);
      expect(allowedTones.has(meta.tone)).toBe(true);
    }

    expect(Object.keys(AUDIT_ACTION_META).length).toBe(
      Object.values(AuditAction).length,
    );
    expect(getAuditActionMeta(AuditAction.SALE_VOID).isCritical).toBe(true);
    expect(getAuditActionMeta(AuditAction.AUTH_LOGIN).isCritical).toBe(false);
  });
});
