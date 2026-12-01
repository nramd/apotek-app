import fs from "node:fs";
import path from "node:path";
import { ApotekRole } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { hasRolePermission } from "@/lib/auth/permissions";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_WINDOW_MS,
  recordLoginFailure,
  resetLoginRateLimiter,
} from "@/lib/auth/rate-limit";
import { changePasswordSchema } from "@/lib/validation/auth";

function walkRouteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkRouteFiles(full));
    } else if (entry.isFile() && entry.name === "route.ts") {
      out.push(full);
    }
  }
  return out.sort();
}

describe("Tahap 13 — Security, RBAC & Rate-Limit Hardening", () => {
  beforeEach(() => {
    resetLoginRateLimiter();
  });

  it("membatasi percobaan login gagal dengan sliding window & membuka blokir setelah clear/expired", () => {
    const key = "ip:198.51.100.42";
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < LOGIN_MAX_ATTEMPTS - 1; i++) {
      const res = recordLoginFailure(key, t0 + i * 1000);
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(LOGIN_MAX_ATTEMPTS - (i + 1));
    }

    const blocked = recordLoginFailure(key, t0 + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    expect(checkLoginRateLimit(key, t0 + 15_000).allowed).toBe(false);
    expect(checkLoginRateLimit(key, t0 + LOGIN_WINDOW_MS + 1).allowed).toBe(
      true,
    );

    recordLoginFailure(key, t0 + LOGIN_WINDOW_MS + 2000);
    clearLoginRateLimit(key);
    expect(checkLoginRateLimit(key, t0 + LOGIN_WINDOW_MS + 3000).allowed).toBe(
      true,
    );
  });

  it("memvalidasi skema ubah password mandiri", () => {
    const ok = changePasswordSchema.safeParse({
      currentPassword: "PasswordLama123",
      newPassword: "PasswordBaru456",
      confirmPassword: "PasswordBaru456",
    });
    expect(ok.success).toBe(true);

    const mismatch = changePasswordSchema.safeParse({
      currentPassword: "PasswordLama123",
      newPassword: "PasswordBaru456",
      confirmPassword: "BedaBanget789",
    });
    expect(mismatch.success).toBe(false);

    const sameAsOld = changePasswordSchema.safeParse({
      currentPassword: "PasswordSama123",
      newPassword: "PasswordSama123",
      confirmPassword: "PasswordSama123",
    });
    expect(sameAsOld.success).toBe(false);
  });

  it("memisahkan hak akses MASTER_MANAGE, PROMO_MANAGE, dan FINANCE_MANAGE per role", () => {
    expect(hasRolePermission(ApotekRole.OWNER, "MASTER_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.OWNER, "PROMO_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.OWNER, "FINANCE_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.OWNER, "USERS_MANAGE")).toBe(true);

    expect(hasRolePermission(ApotekRole.APOTEKER, "MASTER_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.APOTEKER, "PROMO_MANAGE")).toBe(true);
    expect(hasRolePermission(ApotekRole.APOTEKER, "FINANCE_MANAGE")).toBe(false);
    expect(hasRolePermission(ApotekRole.APOTEKER, "USERS_MANAGE")).toBe(false);

    expect(hasRolePermission(ApotekRole.KASIR, "POS_OPERATE")).toBe(true);
    expect(hasRolePermission(ApotekRole.KASIR, "PRESCRIPTION_MANAGE")).toBe(
      true,
    );
    expect(hasRolePermission(ApotekRole.KASIR, "MASTER_MANAGE")).toBe(false);
    expect(hasRolePermission(ApotekRole.KASIR, "PROMO_MANAGE")).toBe(false);
    expect(hasRolePermission(ApotekRole.KASIR, "FINANCE_MANAGE")).toBe(false);
  });

  it("memastikan seluruh API route non-publik melindungi konteks, role/permission, dan status langganan", () => {
    const apiRoot = path.join(process.cwd(), "src/app/api");
    const routeFiles = walkRouteFiles(apiRoot);
    expect(routeFiles.length).toBeGreaterThan(80);

    const publicRoutes = new Set(["auth/login/route.ts", "health/route.ts"]);
    const noRoleMutationAllowed = new Set([
      "auth/login/route.ts",
      "auth/logout/route.ts",
      "auth/switch-apotek/route.ts",
      "auth/change-password/route.ts",
    ]);
    const noSubscriptionWriteAllowed = new Set([
      "auth/login/route.ts",
      "auth/logout/route.ts",
      "auth/switch-apotek/route.ts",
      "auth/change-password/route.ts",
      "admin/tenants/route.ts",
      "admin/tenants/[id]/route.ts",
      "promo/vouchers/validate/route.ts",
    ]);

    for (const file of routeFiles) {
      const rel = path.relative(apiRoot, file).replaceAll(path.sep, "/");
      const content = fs.readFileSync(file, "utf8");

      if (!publicRoutes.has(rel)) {
        expect(
          content,
          `Route ${rel} harus memanggil getApotekContext()`,
        ).toContain("getApotekContext");
      }

      const hasMutation =
        /export async function (POST|PUT|PATCH|DELETE)\b/.test(content);
      if (hasMutation) {
        if (!noRoleMutationAllowed.has(rel)) {
          const hasRoleGuard =
            content.includes("requireRole(") ||
            content.includes("requirePermission(") ||
            content.includes("requirePlatformAdmin(");
          expect(
            hasRoleGuard,
            `Mutasi pada ${rel} harus memiliki guard role/permission`,
          ).toBe(true);
        }

        if (!noSubscriptionWriteAllowed.has(rel)) {
          expect(
            content,
            `Mutasi pada ${rel} harus memanggil requireActiveSubscriptionWrite(ctx)`,
          ).toContain("requireActiveSubscriptionWrite");
        }
      }
    }
  });
});
