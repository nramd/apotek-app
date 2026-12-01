import { DrugClassification } from "@prisma/client";

export type ParsedProductImportRow = {
  lineNumber: number;
  name: string;
  sku: string | null;
  barcode: string | null;
  drugClassification: DrugClassification;
  unitCode: string;
  unitLabel: string;
  buyPrice: string;
  sellPrice: string;
  hetPrice: string;
  stockMinimum: number;
  categoryName: string | null;
  initialStock: string;
  batchCode: string | null;
  expireDate: string | null;
};

export type ProductImportParseError = {
  lineNumber: number;
  message: string;
  rawLine: string;
};

export type ProductImportParseResult = {
  rows: ParsedProductImportRow[];
  errors: ProductImportParseError[];
};

export const PRODUCT_IMPORT_TEMPLATE_CSV = [
  "\uFEFFnama,sku,barcode,golongan,satuan,harga_beli,harga_jual,harga_het,stok_minimum,kategori,stok_awal,kode_batch,tanggal_ed",
  "Paracetamol 500mg Tablet,OBT-PCT500,8991234000011,BIASA,STRIP,3500,5000,6000,20,Obat Bebas,50,BATCH-PCT01,2028-06-30",
  "Amoxicillin 500mg Kaplet,OBT-AMX500,8991234000028,KERAS,STRIP,7200,10000,12000,15,Obat Keras,30,BATCH-AMX01,2027-12-31",
  "Vitamin C 500mg Tablet,VIT-VITC500,8991234000035,BIASA,BOTOL,18000,25000,28000,10,Vitamin & Suplemen,0,,",
].join("\n");

const HEADER_ALIASES: Record<string, string> = {
  nama: "name",
  nama_produk: "name",
  nama_obat: "name",
  product_name: "name",
  name: "name",
  sku: "sku",
  kode: "sku",
  kode_sku: "sku",
  barcode: "barcode",
  ean: "barcode",
  golongan: "drugClassification",
  klasifikasi: "drugClassification",
  classification: "drugClassification",
  drug_classification: "drugClassification",
  satuan: "unit",
  unit: "unit",
  satuan_dasar: "unit",
  harga_beli: "buyPrice",
  beli: "buyPrice",
  hpp: "buyPrice",
  buy_price: "buyPrice",
  harga_jual: "sellPrice",
  jual: "sellPrice",
  sell_price: "sellPrice",
  harga_het: "hetPrice",
  het: "hetPrice",
  het_price: "hetPrice",
  stok_minimum: "stockMinimum",
  stok_min: "stockMinimum",
  min_stok: "stockMinimum",
  stock_minimum: "stockMinimum",
  kategori: "category",
  category: "category",
  stok_awal: "initialStock",
  saldo_awal: "initialStock",
  qty_awal: "initialStock",
  initial_stock: "initialStock",
  kode_batch: "batchCode",
  batch: "batchCode",
  no_batch: "batchCode",
  batch_code: "batchCode",
  tanggal_ed: "expireDate",
  ed: "expireDate",
  expire_date: "expireDate",
  expired_date: "expireDate",
};

const DRUG_CLASS_MAP: Record<string, DrugClassification> = {
  BIASA: DrugClassification.BIASA,
  OBAT_BEBAS: DrugClassification.BIASA,
  BEBAS: DrugClassification.BIASA,
  BEBAS_TERBATAS: DrugClassification.BEBAS_TERBATAS,
  OBAT_BEBAS_TERBATAS: DrugClassification.BEBAS_TERBATAS,
  KERAS: DrugClassification.KERAS,
  OBAT_KERAS: DrugClassification.KERAS,
  PSIKOTROPIKA: DrugClassification.PSIKOTROPIKA,
  NARKOTIKA: DrugClassification.NARKOTIKA,
  ALKES: DrugClassification.ALKES,
  ALAT_KESEHATAN: DrugClassification.ALKES,
  LAINNYA: DrugClassification.LAINNYA,
};

function detectDelimiter(headerLine: string): "," | ";" | "\t" {
  const counts: Record<"," | ";" | "\t", number> = {
    ",": 0,
    ";": 0,
    "\t": 0,
  };
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && (ch === "," || ch === ";" || ch === "\t")) {
      counts[ch]++;
    }
  }
  if (counts["\t"] > counts[","] && counts["\t"] >= counts[";"]) return "\t";
  if (counts[";"] > counts[","]) return ";";
  return ",";
}

function splitCsvLines(text: string): string[] {
  const lines: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '""';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      lines.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
}

function parseCsvRow(line: string, delimiter: "," | ";" | "\t"): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function normalizeHeader(raw: string): string {
  const key = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return HEADER_ALIASES[key] ?? key;
}

function parseNumericInput(
  raw: string | undefined,
  fallback = "0",
): string | null {
  const cleaned = (raw ?? "")
    .trim()
    .replace(/^rp\s*/i, "")
    .replace(/\s+/g, "");
  if (!cleaned) return fallback;

  // Normalisasi separator Indonesia vs standar: mis. "12.500" -> "12500", "12.500,50" -> "12500.50"
  let normalized = cleaned;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,4})?$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+(,\d{1,4})$/.test(cleaned)) {
    normalized = cleaned.replace(",", ".");
  } else if (/^\d{1,3}(,\d{3})+(\.\d{1,4})?$/.test(cleaned)) {
    normalized = cleaned.replace(/,/g, "");
  }

  if (!/^\d{1,14}(\.\d{1,4})?$/.test(normalized)) {
    return null;
  }
  return normalized;
}

function normalizeDrugClassification(raw: string | undefined): DrugClassification | null {
  const cleaned = (raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (!cleaned) return DrugClassification.BIASA;
  return DRUG_CLASS_MAP[cleaned] ?? null;
}

function normalizeDateInput(raw: string | undefined): string | null | "INVALID" {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "INVALID";
}

export function parseProductImportCsv(rawText: string): ProductImportParseResult {
  const stripped = rawText.replace(/^\uFEFF/, "").trim();
  if (!stripped) {
    return {
      rows: [],
      errors: [{ lineNumber: 1, message: "Isi CSV masih kosong.", rawLine: "" }],
    };
  }

  const lines = splitCsvLines(stripped).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      rows: [],
      errors: [
        {
          lineNumber: 1,
          message: "CSV wajib memiliki baris header dan minimal 1 baris data.",
          rawLine: lines[0] ?? "",
        },
      ],
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseCsvRow(lines[0], delimiter).map(normalizeHeader);

  if (!headers.includes("name")) {
    return {
      rows: [],
      errors: [
        {
          lineNumber: 1,
          message: "Kolom wajib 'nama' tidak ditemukan pada baris header CSV.",
          rawLine: lines[0],
        },
      ],
    };
  }

  const rows: ParsedProductImportRow[] = [];
  const errors: ProductImportParseError[] = [];

  for (let idx = 1; idx < lines.length; idx++) {
    const lineNumber = idx + 1;
    const rawLine = lines[idx];
    const cols = parseCsvRow(rawLine, delimiter);
    const rec: Record<string, string> = {};
    headers.forEach((h, colIdx) => {
      if (h) rec[h] = cols[colIdx] ?? "";
    });

    const name = (rec.name ?? "").trim();
    if (name.length < 2) {
      errors.push({
        lineNumber,
        message: "Nama produk minimal 2 karakter.",
        rawLine,
      });
      continue;
    }

    const drugClassification = normalizeDrugClassification(rec.drugClassification);
    if (!drugClassification) {
      errors.push({
        lineNumber,
        message: `Golongan obat "${rec.drugClassification}" tidak dikenal (gunakan BIASA, BEBAS_TERBATAS, KERAS, PSIKOTROPIKA, NARKOTIKA, ALKES, atau LAINNYA).`,
        rawLine,
      });
      continue;
    }

    const rawUnit = (rec.unit ?? "").trim() || "PCS";
    const unitCode = rawUnit.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 20) || "PCS";
    const unitLabel = rawUnit.slice(0, 40);

    const buyPrice = parseNumericInput(rec.buyPrice, "0");
    const sellPrice = parseNumericInput(rec.sellPrice, "0");
    const hetPrice = parseNumericInput(rec.hetPrice, "0");
    const initialStock = parseNumericInput(rec.initialStock, "0");

    if (!buyPrice || !sellPrice || !hetPrice || !initialStock) {
      errors.push({
        lineNumber,
        message: "Format angka pada harga atau stok awal tidak valid.",
        rawLine,
      });
      continue;
    }

    const stockMinRaw = (rec.stockMinimum ?? "").trim();
    const stockMinimum = stockMinRaw ? Number(stockMinRaw) : 0;
    if (!Number.isInteger(stockMinimum) || stockMinimum < 0) {
      errors.push({
        lineNumber,
        message: "Stok minimum harus berupa bilangan bulat >= 0.",
        rawLine,
      });
      continue;
    }

    const expireDate = normalizeDateInput(rec.expireDate);
    if (expireDate === "INVALID") {
      errors.push({
        lineNumber,
        message: "Format tanggal ED tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).",
        rawLine,
      });
      continue;
    }

    rows.push({
      lineNumber,
      name: name.slice(0, 200),
      sku: (rec.sku ?? "").trim() ? (rec.sku ?? "").trim().slice(0, 60) : null,
      barcode: (rec.barcode ?? "").trim()
        ? (rec.barcode ?? "").trim().slice(0, 60)
        : null,
      drugClassification,
      unitCode,
      unitLabel,
      buyPrice,
      sellPrice,
      hetPrice,
      stockMinimum,
      categoryName: (rec.category ?? "").trim()
        ? (rec.category ?? "").trim().slice(0, 80)
        : null,
      initialStock,
      batchCode: (rec.batchCode ?? "").trim()
        ? (rec.batchCode ?? "").trim().slice(0, 60)
        : null,
      expireDate,
    });
  }

  return { rows, errors };
}
