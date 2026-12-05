"use client";

import { Save, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import {
  SortableTh,
  TableContainer,
} from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
import { formatRupiah } from "@/lib/currency";
import type { PricingAnalysisDto } from "@/server/analytics/queries";

export function PricingClient({ initialData }: { initialData: PricingAnalysisDto }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialData.rows);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const r of initialData.rows) {
      map[r.productId] = r.currentSellPrice;
    }
    return map;
  });

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(rows, {
    name: (r) => r.productName,
    cost: (r) => Number(r.referenceCost),
    sell: (r) => Number(r.currentSellPrice),
    margin: (r) => (r.marginPercent ? Number(r.marginPercent) : -999),
  });

  const changedItems = useMemo(() => {
    return rows
      .filter((r) => {
        const draft = priceDrafts[r.productId];
        return (
          draft !== undefined &&
          Number(draft) > 0 &&
          Number(draft) !== Number(r.currentSellPrice)
        );
      })
      .map((r) => ({
        productId: r.productId,
        packagingUnitId: r.defaultUnitId,
        newSellingPrice: priceDrafts[r.productId]!,
      }));
  }, [rows, priceDrafts]);

  function applySuggestedToWeakRows() {
    setPriceDrafts((prev) => {
      const next = { ...prev };
      for (const r of rows) {
        if (r.status === "LOSS" || r.status === "THIN") {
          next[r.productId] = r.suggestedSellPrice;
        }
      }
      return next;
    });
  }

  async function handleSaveBulk() {
    if (changedItems.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/analytics/pricing/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: changedItems }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal menyimpan perubahan harga.",
        });
        return;
      }

      const refreshedRes = await fetch(
        `/api/analytics/pricing?minMarginPercent=${initialData.minMarginPercent}`,
      );
      if (refreshedRes.ok) {
        const refreshedJson = (await refreshedRes.json()) as {
          data: PricingAnalysisDto;
        };
        setRows(refreshedJson.data.rows);
        const nextMap: Record<string, string> = {};
        for (const r of refreshedJson.data.rows) {
          nextMap[r.productId] = r.currentSellPrice;
        }
        setPriceDrafts(nextMap);
      }

      setFeedback({
        type: "success",
        text: `${json.data.updatedCount} harga jual produk berhasil diperbarui.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat memperbarui harga.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Total SKU Dianalisis
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {rows.length} SKU
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Jual Rugi / Di Bawah HNA
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-danger">
            {rows.filter((r) => r.status === "LOSS").length} SKU
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Margin Tipis (&lt; {initialData.minMarginPercent}%)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-warning">
            {rows.filter((r) => r.status === "THIN").length} SKU
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Margin Sehat
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-success">
            {rows.filter((r) => r.status === "HEALTHY").length} SKU
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Bandingkan harga jual dasar OFFLINE dengan HPP/beli terakhir. Ubah harga langsung di tabel lalu klik Simpan Massal.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={applySuggestedToWeakRows}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Terapkan Harga Saran ke Semua Rugi/Tipis
          </Button>
          <Button
            size="sm"
            disabled={saving || changedItems.length === 0}
            onClick={() => void handleSaveBulk()}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {saving
              ? "Menyimpan..."
              : `Simpan Update Harga Massal (${changedItems.length})`}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <TableContainer>
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border bg-surface">
            <tr>
              <SortableTh
                label="Produk & Status"
                active={sortKey === "name"}
                direction={sortDir}
                onClick={() => toggleSort("name")}
              />
              <SortableTh
                label="Beli Acuan / Terakhir"
                align="right"
                active={sortKey === "cost"}
                direction={sortDir}
                onClick={() => toggleSort("cost")}
              />
              <SortableTh
                label="Harga Jual Saat Ini"
                align="right"
                active={sortKey === "sell"}
                direction={sortDir}
                onClick={() => toggleSort("sell")}
              />
              <SortableTh
                label="Margin"
                align="right"
                active={sortKey === "margin"}
                direction={sortDir}
                onClick={() => toggleSort("margin")}
              />
              <th className="px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Saran ({initialData.minMarginPercent}%)
              </th>
              <th className="w-40 px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Harga Jual Baru
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {sortedItems.map((r) => {
                const tone =
                  r.status === "LOSS"
                    ? "rose"
                    : r.status === "THIN"
                      ? "amber"
                      : "emerald";
                const draftVal = priceDrafts[r.productId] ?? r.currentSellPrice;
                const isModified = Number(draftVal) !== Number(r.currentSellPrice);

                return (
                  <tr
                    key={r.productId}
                    className={isModified ? "bg-primary-soft/45" : "hover:bg-surface-subtle/60"}
                  >
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <Badge tone={tone}>{r.status}</Badge>
                        <Link
                          href={`/master/produk/${r.productId}`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {r.productName}
                        </Link>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-quiet">
                        {r.sku ?? "-"} · Satuan: {r.defaultUnitLabel}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
                      <div className="font-semibold">
                        {formatRupiah(r.referenceCost)}
                      </div>
                      <div className="text-[10px] text-quiet">
                        Ref: {formatRupiah(r.priceBuyRef)}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(r.currentSellPrice)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold tabular-nums ${
                        r.status === "LOSS"
                          ? "text-status-danger"
                          : r.status === "THIN"
                            ? "text-status-warning"
                            : "text-status-success"
                      }`}
                    >
                      <div>{formatRupiah(r.marginAmount)}</div>
                      <div className="text-[10px]">
                        {r.marginPercent ? `${r.marginPercent}%` : "N/A"}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                      {formatRupiah(r.suggestedSellPrice)}
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="1"
                        step="any"
                        aria-label={`Harga jual baru ${r.productName}`}
                        value={draftVal}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({
                            ...prev,
                            [r.productId]: e.target.value,
                          }))
                        }
                        className="h-8 text-right text-xs"
                      />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </TableContainer>
    </div>
  );
}
