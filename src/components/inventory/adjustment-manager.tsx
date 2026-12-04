"use client";

import { StockAdjustmentReason } from "@prisma/client";
import { CheckCircle2, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type {
  InventoryLotOption,
  StockAdjustmentDto,
} from "@/server/inventory/dto";
import type { WarehouseDto } from "@/server/master/queries";

const REASON_LABELS: Record<StockAdjustmentReason, string> = {
  RUSAK: "Barang Rusak",
  PECAH: "Kemasan Pecah / Bocor",
  HILANG: "Selisih Hilang",
  SAMPEL: "Sampel / Uji",
  KOREKSI_MASUK: "Koreksi Masuk",
  KOREKSI_KELUAR: "Koreksi Keluar",
  LAINNYA: "Alasan Lainnya",
};

type AdjLine = {
  key: string;
  stockLotId: string;
  direction: "IN" | "OUT";
  qty: string;
  notes: string;
};

export function AdjustmentManager({
  initialItems,
  warehouses,
  defaultWarehouseId,
  initialLots,
  todayStr,
}: {
  initialItems: StockAdjustmentDto[];
  warehouses: WarehouseDto[];
  defaultWarehouseId: string;
  initialLots: InventoryLotOption[];
  todayStr: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [showForm, setShowForm] = useState(false);

  const [warehouseId, setWarehouseId] = useState(defaultWarehouseId);
  const [lots, setLots] = useState(initialLots);
  const [loadingLots, setLoadingLots] = useState(false);

  const [reason, setReason] = useState<StockAdjustmentReason>(
    StockAdjustmentReason.RUSAK,
  );
  const [adjustmentDate, setAdjustmentDate] = useState(todayStr);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<AdjLine[]>([
    {
      key: "line-1",
      stockLotId: initialLots[0]?.id ?? "",
      direction: "OUT",
      qty: "1",
      notes: "",
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Rekap angka
  let positiveCount = 0;
  let negativeCount = 0;
  let netDiff = D(0);
  for (const adj of items) {
    netDiff = roundMoney(netDiff.add(D(adj.totalDiffValue)));
    for (const it of adj.items) {
      if (D(it.qtyDelta).gt(0)) positiveCount += 1;
      if (D(it.qtyDelta).lt(0)) negativeCount += 1;
    }
  }

  async function handleWarehouseChange(nextWhId: string) {
    setWarehouseId(nextWhId);
    setLoadingLots(true);
    try {
      const res = await fetch(
        `/api/inventory/lots?warehouseId=${encodeURIComponent(nextWhId)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as { data?: InventoryLotOption[] };
        const nextLots = json.data ?? [];
        setLots(nextLots);
        setLines([
          {
            key: `line-${Date.now()}`,
            stockLotId: nextLots[0]?.id ?? "",
            direction: "OUT",
            qty: "1",
            notes: "",
          },
        ]);
      }
    } finally {
      setLoadingLots(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/inventory/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId,
          reason,
          adjustmentDate,
          notes,
          items: lines.map((l) => ({
            stockLotId: l.stockLotId,
            direction: l.direction,
            qty: l.qty || "0",
            notes: l.notes,
          })),
        }),
      });
      const json = (await res.json()) as {
        data?: StockAdjustmentDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan penyesuaian stok.");
        return;
      }

      setItems((prev) => [json.data!, ...prev]);
      setShowForm(false);
      setSuccessMsg(`Penyesuaian stok ${json.data.code} berhasil diposting.`);
      await handleWarehouseChange(warehouseId);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Rekap 3 Kartu */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="erp-card p-4">
          <p className="text-xs text-muted-foreground">Baris Penyesuaian Positif (+)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-primary">
            {positiveCount} item
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-muted-foreground">Baris Penyesuaian Negatif (-)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {negativeCount} item
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-muted-foreground">Net Selisih Nilai Persediaan</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {formatRupiah(netDiff.toFixed(2))}
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => setShowForm((v) => !v)}>
          <SlidersHorizontal className="h-4 w-4" />
          {showForm ? "Tutup Form" : "+ Sesuaikan Stok"}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="erp-card p-4 space-y-4">
          <h2 className="text-sm font-bold text-heading">
            Buat Penyesuaian Stok Batch
          </h2>

          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Gudang" required>
              <Select
                value={warehouseId}
                onChange={(e) => handleWarehouseChange(e.target.value)}
              >
                {warehouses
                  .filter((w) => w.isActive)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Alasan Penyesuaian" required>
              <Select
                value={reason}
                onChange={(e) =>
                  setReason(e.target.value as StockAdjustmentReason)
                }
              >
                {Object.values(StockAdjustmentReason).map((r) => (
                  <option key={r} value={r}>
                    {REASON_LABELS[r]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tanggal" required>
              <Input
                type="date"
                value={adjustmentDate}
                onChange={(e) => setAdjustmentDate(e.target.value)}
              />
            </Field>
            <Field label="Catatan Dokumen">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan singkat..."
              />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground-secondary">
                Daftar Batch {loadingLots ? "(Memuat lot...)" : ""}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={lots.length === 0}
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    {
                      key: `line-${Date.now()}-${prev.length}`,
                      stockLotId: lots[0]?.id ?? "",
                      direction: "OUT",
                      qty: "1",
                      notes: "",
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Baris
              </Button>
            </div>

            {lots.length === 0 ? (
              <p className="rounded-lg bg-surface-subtle p-3 text-xs text-muted-foreground">
                Belum ada batch stok aktif di gudang ini.
              </p>
            ) : (
              <div className="space-y-2">
                {lines.map((line, idx) => (
                  <div
                    key={line.key}
                    className="grid gap-2 rounded-lg border border-border p-2.5 md:grid-cols-[2fr_120px_130px_1.2fr_40px]"
                  >
                    <Select
                      value={line.stockLotId}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, stockLotId: e.target.value } : l,
                          ),
                        )
                      }
                    >
                      {lots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.productName} · Batch {lot.batchCode} (Sisa:{" "}
                          {formatIndonesianNumber(lot.qtyRemaining, 2)}{" "}
                          {lot.defaultUnitLabel})
                        </option>
                      ))}
                    </Select>

                    <Select
                      value={line.direction}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? {
                                  ...l,
                                  direction: e.target.value as "IN" | "OUT",
                                }
                              : l,
                          ),
                        )
                      }
                    >
                      <option value="OUT">Kurangi (-)</option>
                      <option value="IN">Tambah (+)</option>
                    </Select>

                    <DecimalInput
                      dp={4}
                      value={line.qty}
                      onChange={(val) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, qty: val } : l,
                          ),
                        )
                      }
                    />

                    <Input
                      value={line.notes}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, notes: e.target.value } : l,
                          ),
                        )
                      }
                      placeholder="Catatan baris..."
                    />

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={lines.length === 1}
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Hapus baris"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowForm(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting || lots.length === 0}
            >
              {submitting ? "Menyimpan..." : "Posting Penyesuaian"}
            </Button>
          </div>
        </form>
      )}

      {/* Tabel Riwayat Penyesuaian */}
      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Kode &amp; Tanggal</th>
                <th className="px-3 py-2.5">Gudang</th>
                <th className="px-3 py-2.5">Alasan</th>
                <th className="px-3 py-2.5">Ringkasan Batch</th>
                <th className="px-3 py-2.5 text-right">Selisih Nilai (HPP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                    Belum ada riwayat penyesuaian stok manual.
                  </td>
                </tr>
              ) : (
                items.map((adj) => (
                  <tr key={adj.id} className="hover:bg-surface-subtle/70">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold text-foreground">
                        {adj.code}
                      </div>
                      <div className="text-[11px] tabular-nums text-quiet">
                        {adj.adjustmentDate.slice(0, 10)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-foreground-secondary">
                      {adj.warehouseName}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge tone="slate">{REASON_LABELS[adj.reason]}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {adj.items
                        .map(
                          (it) =>
                            `${it.productName} [${it.batchCode}: ${D(it.qtyDelta).gt(0) ? "+" : ""}${formatIndonesianNumber(it.qtyDelta, 2)} ${it.unitLabel}]`,
                        )
                        .join(", ")}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-bold tabular-nums ${
                        D(adj.totalDiffValue).lt(0)
                          ? "text-rose-700"
                          : "text-primary"
                      }`}
                    >
                      {formatRupiah(adj.totalDiffValue)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
