import fs from "node:fs";
import path from "node:path";
import { DrugClassification } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  parseProductImportCsv,
  PRODUCT_IMPORT_TEMPLATE_CSV,
} from "@/lib/csv-import";
import { detectImageMagicExt } from "@/lib/image-magic";
import { productImportBatchSchema } from "@/lib/validation/product-import";

function walkPageFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkPageFiles(full));
    } else if (entry.isFile() && entry.name === "page.tsx") {
      out.push(full);
    }
  }
  return out.sort();
}

describe("Tahap 14 — Hardening, Magic Bytes & CSV Import", () => {
  it("memvalidasi magic bytes JPEG, PNG, WEBP dan menolak file palsu", () => {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 4, 5, 6, 7]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const fakeTxt = new TextEncoder().encode("bukan gambar asli sama sekali");

    expect(detectImageMagicExt(jpg)).toBe("jpg");
    expect(detectImageMagicExt(png)).toBe("png");
    expect(detectImageMagicExt(webp)).toBe("webp");
    expect(detectImageMagicExt(fakeTxt)).toBeNull();
    expect(detectImageMagicExt(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });

  it("mem-parse template CSV bawaan dan berbagai pemisah (koma, titik koma, tab)", () => {
    const templateParsed = parseProductImportCsv(PRODUCT_IMPORT_TEMPLATE_CSV);
    expect(templateParsed.errors).toHaveLength(0);
    expect(templateParsed.rows).toHaveLength(3);
    expect(templateParsed.rows[0].name).toBe("Paracetamol 500mg Tablet");
    expect(templateParsed.rows[1].drugClassification).toBe(
      DrugClassification.KERAS,
    );

    const semicolonCsv = [
      "nama_produk;kode;golongan;satuan;harga_beli;harga_jual;stok_awal;tanggal_ed",
      '"Obat Batuk, Sirup 60ml";SYR-01;BEBAS_TERBATAS;BOTOL;12.500;17.500;10;31/12/2027',
    ].join("\n");
    const semiParsed = parseProductImportCsv(semicolonCsv);
    expect(semiParsed.errors).toHaveLength(0);
    expect(semiParsed.rows[0].name).toBe("Obat Batuk, Sirup 60ml");
    expect(semiParsed.rows[0].buyPrice).toBe("12500");
    expect(semiParsed.rows[0].sellPrice).toBe("17500");
    expect(semiParsed.rows[0].expireDate).toBe("2027-12-31");

    const tsv = [
      "nama\tsatuan\tharga_beli\tharga_jual",
      "Antasida Doen\tSTRIP\t2000\t3500",
      "X\tSTRIP\tabc\t3500",
    ].join("\n");
    const tsvParsed = parseProductImportCsv(tsv);
    expect(tsvParsed.rows).toHaveLength(1);
    expect(tsvParsed.errors).toHaveLength(1);
  });

  it("memvalidasi skema batch import produk", () => {
    const parsedTemplate = parseProductImportCsv(PRODUCT_IMPORT_TEMPLATE_CSV);
    const valid = productImportBatchSchema.safeParse({
      skipDuplicateSku: true,
      rows: parsedTemplate.rows,
    });
    expect(valid.success).toBe(true);

    const empty = productImportBatchSchema.safeParse({ rows: [] });
    expect(empty.success).toBe(false);
  });

  it("memastikan seluruh case export memiliki guard RBAC dan halaman operasional memakai getPageApotekContext", () => {
    const exportSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/reports/export/route.ts"),
      "utf8",
    );
    const cases = [
      "laba-rugi",
      "penjualan",
      "pembelian",
      "kartu-stok",
      "stok-ed",
      "pareto",
      "defecta",
      "buku-kas",
      "audit-log",
    ];
    for (const c of cases) {
      const idx = exportSrc.indexOf(`case "${c}":`);
      expect(idx, `case "${c}" tidak ditemukan`).toBeGreaterThan(-1);
      const snippet = exportSrc.slice(idx, idx + 220);
      expect(
        snippet.includes("requirePermission(") || snippet.includes("requireRole("),
        `case "${c}" pada /api/reports/export harus memiliki guard role/permission`,
      ).toBe(true);
    }

    const opPages = walkPageFiles(
      path.join(process.cwd(), "src/app/(operasional)"),
    );
    expect(opPages.length).toBeGreaterThan(50);
    for (const page of opPages) {
      const content = fs.readFileSync(page, "utf8");
      expect(
        content.includes("getApotekContext("),
        `Halaman ${path.relative(process.cwd(), page)} harus memakai getPageApotekContext() bukan getApotekContext()`,
      ).toBe(false);
    }
  });
});
