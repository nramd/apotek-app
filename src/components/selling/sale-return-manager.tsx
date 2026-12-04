"use client";

import { ReturnSettlementType } from "@prisma/client";
import { Plus, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type {
  ReturnableSaleInvoiceDto,
  SaleReturnListItem,
} from "@/server/selling/dto";

export function SaleReturnManager({
  initialReturns,
  returnableSales,
  todayStr,
  initialSaleId,
}: {
  initialReturns: SaleReturnListItem[];
  returnableSales: ReturnableSaleInvoiceDto[];
  todayStr: string;
  initialSaleId?: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(Boolean(initialSaleId));
  const [selectedSaleId, setSelectedSaleId] = useState(
    initialSaleId && returnableSales.some((s) => s.id === initialSaleId)
      ? initialSaleId
      : (returnableSales[0]?.id ?? ""),
  );
  const [returnDate, setReturnDate] = useState(todayStr);
  const [settlementType, setSettlementType] = useState<ReturnSettlementType>(
    ReturnSettlementType.CASH,
  );
  const [notes, setNotes] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const selectedSale = useMemo(
    () => returnableSales.find((s) => s.id === selectedSaleId) ?? null,
    [returnableSales, selectedSaleId],
  );

  const previewRefund = useMemo(() => {
    if (!selectedSale) return D(0);
    return selectedSale.items.reduce((acc, it) => {
      try {
        const q = D(qtyMap[it.saleItemId] || "0");
        if (q.lte(0)) return acc;
        return roundMoney(acc.add(q.mul(D(it.netUnitPrice))));
      } catch {
        return acc;
      }
    }, D(0));
  }, [selectedSale, qtyMap]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSale) return;

    const payloadItems = selectedSale.items
      .map((it) => ({
        saleItemId: it.saleItemId,
        qty: qtyMap[it.saleItemId] || "0",
        reason: reasonMap[it.saleItemId] || null,
      }))
      .filter((it) => {
        try {
          return D(it.qty).gt(0);
        } catch {
          return false;
        }
      });

    if (payloadItems.length === 0) {
      setFeedback({
        type: "err",
        text: "Isi minimal 1 item dengan kuantitas retur > 0.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/selling/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saleInvoiceId: selectedSale.id,
          returnDate,
          settlementType,
          notes: notes || null,
          items: payloadItems,
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal memproses retur penjualan.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Retur Penjualan ${json.data?.code ?? ""} berhasil dicatat dan stok batch telah dipulihkan.`,
      });
      setQtyMap({});
      setReasonMap({});
      setNotes("");
      setShowForm(false);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 erp-card p-3">
        <div className="text-xs text-muted-foreground">
          Struk penjualan valid yang masih memiliki sisa item dapat diretur:{" "}
          <span className="font-semibold text-foreground">
            {returnableSales.length} transaksi
          </span>
        </div>
        <Button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          disabled={returnableSales.length === 0}
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form Retur" : "Buat Retur Penjualan"}
        </Button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showForm && selectedSale && (
        <form onSubmit={handleSubmit} className="erp-card p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-foreground">
              Form Retur Penjualan (Pemulihan Stok Batch SALE_RETURN_IN)
            </h2>
            <span className="text-xs font-bold tabular-nums text-primary">
              Estimasi Refund: {formatRupiah(previewRefund.toFixed(2))}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Pilih Struk Penjualan">
              <Select
                value={selectedSaleId}
                onChange={(e) => {
                  setSelectedSaleId(e.target.value);
                  setQtyMap({});
                }}
              >
                {returnableSales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sysInvoiceCode} — {s.customerName ?? "Umum"}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tanggal Retur">
              <Input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </Field>
            <Field label="Metode Refund">
              <Select
                value={settlementType}
                onChange={(e) =>
                  setSettlementType(e.target.value as ReturnSettlementType)
                }
              >
                <option value={ReturnSettlementType.CASH}>
                  Pengembalian Uang Tunai (Kas)
                </option>
                <option value={ReturnSettlementType.CREDIT_NOTE}>
                  Potong Piutang / Nota Kredit
                </option>
              </Select>
            </Field>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2">Produk</th>
                  <th className="px-2.5 py-2 text-right">Bisa Diretur</th>
                  <th className="px-2.5 py-2 text-right">Harga Jual Netto</th>
                  <th className="px-2.5 py-2 w-32">Qty Retur</th>
                  <th className="px-2.5 py-2">Alasan Retur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {selectedSale.items.map((it) => (
                  <tr key={it.saleItemId}>
                    <td className="px-2.5 py-2 font-semibold text-foreground">
                      {it.productName}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatIndonesianNumber(it.qtyReturnable, 2)}{" "}
                      {it.packagingUnitLabel}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatRupiah(it.netUnitPrice)}
                    </td>
                    <td className="px-2.5 py-2">
                      <DecimalInput
                        dp={2}
                        value={qtyMap[it.saleItemId] ?? "0"}
                        onChange={(v) =>
                          setQtyMap((prev) => ({ ...prev, [it.saleItemId]: v }))
                        }
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <Input
                        placeholder="Salah beli / alergi..."
                        value={reasonMap[it.saleItemId] ?? ""}
                        onChange={(e) =>
                          setReasonMap((prev) => ({
                            ...prev,
                            [it.saleItemId]: e.target.value,
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Field label="Catatan Retur">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              <RotateCcw className="h-3.5 w-3.5" />
              {submitting ? "Memproses..." : "Simpan Retur Penjualan"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">No. Retur</th>
              <th className="px-3 py-2.5">No. Struk Asal</th>
              <th className="px-3 py-2.5">Pelanggan / Gudang</th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Penyelesaian</th>
              <th className="px-3 py-2.5 text-right">Item</th>
              <th className="px-3 py-2.5 text-right">Total Refund</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {initialReturns.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Belum ada riwayat retur penjualan.
                </td>
              </tr>
            ) : (
              initialReturns.map((r) => (
                <tr key={r.id} className="hover:bg-surface-subtle/80">
                  <td className="px-3 py-2 font-mono font-semibold text-foreground">
                    {r.code}
                  </td>
                  <td className="px-3 py-2 font-mono text-foreground-secondary">
                    {r.sysInvoiceCode}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-foreground">
                      {r.customerName ?? "Umum"}
                    </div>
                    <div className="text-[10px] text-quiet">
                      {r.warehouseName}
                    </div>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    {r.returnDate}
                  </td>
                  <td className="px-3 py-2">
                    <Badge
                      tone={
                        r.settlementType === ReturnSettlementType.CASH
                          ? "emerald"
                          : "amber"
                      }
                    >
                      {r.settlementType === ReturnSettlementType.CASH
                        ? "Tunai / Kas"
                        : "Nota Kredit"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.itemCount}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(r.totalRefund)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
