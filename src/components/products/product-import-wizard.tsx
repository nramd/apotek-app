"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select, Textarea } from "@/components/ui/form-controls";
import {
  parseProductImportCsv,
  PRODUCT_IMPORT_TEMPLATE_CSV,
} from "@/lib/csv-import";
import { formatRupiah } from "@/lib/currency";
import type { WarehouseDto } from "@/server/master/queries";

type ImportResultState = {
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  initialLotsCreated: number;
  skipped: Array<{ lineNumber: number; name: string; reason: string }>;
};

export function ProductImportWizard({
  warehouses,
  defaultWarehouseId,
}: {
  warehouses: WarehouseDto[];
  defaultWarehouseId: string;
}) {
  const router = useRouter();
  const [rawCsv, setRawCsv] = useState("");
  const [warehouseId, setWarehouseId] = useState(defaultWarehouseId);
  const [skipDuplicateSku, setSkipDuplicateSku] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResultState | null>(null);

  const parsed = useMemo(() => {
    if (!rawCsv.trim()) {
      return { rows: [], errors: [] };
    }
    return parseProductImportCsv(rawCsv);
  }, [rawCsv]);

  function handleDownloadTemplate() {
    const blob = new Blob([PRODUCT_IMPORT_TEMPLATE_CSV], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-import-obat.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setResult(null);
    const text = await file.text();
    setRawCsv(text);
  }

  async function handleSubmitImport() {
    if (parsed.rows.length === 0) return;
    setSubmitting(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId,
          skipDuplicateSku,
          rows: parsed.rows,
        }),
      });
      const json = (await res.json()) as {
        data?: ImportResultState;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal mengimpor data produk.");
        return;
      }
      setResult(json.data);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="erp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-heading">
                Unggah CSV atau Tempel (Paste) Langsung dari Excel
              </h2>
              <p className="text-xs text-muted-foreground">
                Mendukung pemisah koma (<code>,</code>), titik koma (<code>;</code>), atau tab dari copy-paste spreadsheet (maks. 500 baris per import).
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadTemplate}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh Template CSV
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pilih Berkas (.csv / .txt)">
            <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border-strong bg-surface-subtle px-3 text-xs font-medium text-foreground-secondary hover:border-primary">
              <Upload className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Pilih file CSV dari komputer...</span>
              <input
                type="file"
                accept=".csv,.txt,.tsv,text/csv,text/plain"
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
            </label>
          </Field>

          <Field label="Gudang Penerima Saldo Awal">
            <Select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
            >
              {warehouses
                .filter((w) => w.isActive)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} {w.isDefault ? "(Default)" : ""}
                  </option>
                ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Data CSV / Copy-Paste Excel"
          hint="Kolom: nama,sku,barcode,golongan,satuan,harga_beli,harga_jual,harga_het,stok_minimum,kategori,stok_awal,kode_batch,tanggal_ed"
        >
          <Textarea
            rows={7}
            value={rawCsv}
            onChange={(e) => {
              setRawCsv(e.target.value);
              setResult(null);
            }}
            placeholder={
              "nama,sku,barcode,golongan,satuan,harga_beli,harga_jual,harga_het,stok_minimum,kategori,stok_awal,kode_batch,tanggal_ed\nParacetamol 500mg,OBT-PCT,899123,BIASA,STRIP,3500,5000,6000,20,Obat Bebas,50,BCH-01,2028-06-30"
            }
            className="font-mono text-xs"
          />
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            label="Lewati otomatis bila kode SKU sudah terdaftar di apotek ini"
            checked={skipDuplicateSku}
            onChange={(e) => setSkipDuplicateSku(e.target.checked)}
          />

          <div className="flex items-center gap-2">
            {rawCsv.trim() && (
              <>
                <Badge tone="emerald">{parsed.rows.length} baris valid</Badge>
                {parsed.errors.length > 0 && (
                  <Badge tone="rose">{parsed.errors.length} baris error</Badge>
                )}
              </>
            )}
            <Button
              type="button"
              disabled={submitting || parsed.rows.length === 0}
              onClick={() => void handleSubmitImport()}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {submitting
                ? "Mengimpor..."
                : `Import Sekarang (${parsed.rows.length} Produk)`}
            </Button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      {result && (
        <div className="erp-card border-emerald-200 bg-emerald-50/50 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>
              Import Selesai: {result.importedCount} produk berhasil ditambahkan,{" "}
              {result.initialLotsCreated} batch saldo awal tercatat,{" "}
              {result.skippedCount} dilewati.
            </span>
          </div>
          {result.skipped.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-foreground-secondary">
              {result.skipped.slice(0, 10).map((s) => (
                <li key={`${s.lineNumber}-${s.name}`}>
                  Baris {s.lineNumber} ({s.name}): {s.reason}
                </li>
              ))}
            </ul>
          )}
          <div className="pt-1">
            <Link
              href="/master/produk"
              className="font-semibold text-primary hover:underline"
            >
              Lihat Daftar Master Produk →
            </Link>
          </div>
        </div>
      )}

      {parsed.errors.length > 0 && (
        <div className="erp-card border-amber-200 bg-amber-50/40 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Baris Bermasalah ({parsed.errors.length})</span>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-amber-900">
            {parsed.errors.slice(0, 15).map((err) => (
              <li key={`${err.lineNumber}-${err.message}`}>
                Baris {err.lineNumber}: {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {parsed.rows.length > 0 && (
        <div className="erp-card overflow-hidden">
          <div className="border-b border-border bg-surface-subtle px-4 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-heading">
              Pratinjau Data Import ({parsed.rows.length} baris)
            </h3>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-subtle text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Nama Produk</th>
                <th className="px-3 py-2.5">SKU / Barcode</th>
                <th className="px-3 py-2.5">Golongan</th>
                <th className="px-3 py-2.5">Satuan</th>
                <th className="px-3 py-2.5 text-right">Harga Beli</th>
                <th className="px-3 py-2.5 text-right">Harga Jual</th>
                <th className="px-3 py-2.5 text-right">Stok Awal</th>
                <th className="px-3 py-2.5">Batch &amp; ED</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {parsed.rows.slice(0, 50).map((row) => (
                <tr key={`${row.lineNumber}-${row.name}`}>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    {row.lineNumber}
                  </td>
                  <td className="px-3 py-2 font-semibold text-foreground">
                    {row.name}
                    {row.categoryName && (
                      <div className="text-[11px] font-normal text-muted-foreground">
                        {row.categoryName}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                    <div>{row.sku ?? "-"}</div>
                    {row.barcode && (
                      <div className="text-quiet">{row.barcode}</div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone="slate">{row.drugClassification}</Badge>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px]">
                    {row.unitCode}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatRupiah(row.buyPrice)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-primary">
                    {formatRupiah(row.sellPrice)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {row.initialStock}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                    {Number(row.initialStock) > 0
                      ? `${row.batchCode ?? "Auto"} · ${row.expireDate ?? "+2 thn"}`
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}
