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
  PurchaseReturnListItem,
  PurchaseReturnableInvoiceDto,
} from "@/server/purchasing/dto";

export function PurchaseReturnManager({
  initialReturns,
  returnableInvoices,
  todayStr,
  initialInvoiceId,
}: {
  initialReturns: PurchaseReturnListItem[];
  returnableInvoices: PurchaseReturnableInvoiceDto[];
  todayStr: string;
  initialInvoiceId?: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(Boolean(initialInvoiceId));
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(
    initialInvoiceId &&
      returnableInvoices.some((inv) => inv.id === initialInvoiceId)
      ? initialInvoiceId
      : (returnableInvoices[0]?.id ?? ""),
  );
  const [returnDate, setReturnDate] = useState(todayStr);
  const [settlementType, setSettlementType] = useState<ReturnSettlementType>(
    ReturnSettlementType.CREDIT_NOTE,
  );
  const [notes, setNotes] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const selectedInvoice = useMemo(
    () => returnableInvoices.find((inv) => inv.id === selectedInvoiceId) ?? null,
    [returnableInvoices, selectedInvoiceId],
  );

  const returnPreviewTotal = useMemo(() => {
    if (!selectedInvoice) return D(0);
    return selectedInvoice.items.reduce((acc, it) => {
      try {
        const q = D(qtyMap[it.purchaseInvoiceItemId] || "0");
        if (q.lte(0)) return acc;
        return roundMoney(acc.add(q.mul(D(it.netUnitValue))));
      } catch {
        return acc;
      }
    }, D(0));
  }, [selectedInvoice, qtyMap]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInvoice) return;

    const payloadItems = selectedInvoice.items
      .map((it) => ({
        purchaseInvoiceItemId: it.purchaseInvoiceItemId,
        qty: qtyMap[it.purchaseInvoiceItemId] || "0",
        reason: reasonMap[it.purchaseInvoiceItemId] || null,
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
      const res = await fetch("/api/purchasing/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseInvoiceId: selectedInvoice.id,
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
          text: json.error?.message ?? "Gagal memproses retur pembelian.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Retur Pembelian ${json.data?.code ?? ""} berhasil dicatat dan stok batch telah dikurangi.`,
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
          Faktur aktif yang masih memiliki sisa batch stok dapat diretur:{" "}
          <span className="font-semibold text-foreground">
            {returnableInvoices.length} faktur
          </span>
        </div>
        <Button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          disabled={returnableInvoices.length === 0}
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form Retur" : "Buat Retur Pembelian"}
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

      {showForm && selectedInvoice && (
        <form onSubmit={handleSubmit} className="erp-card p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-foreground">
              Form Retur Pembelian (Potong Batch &amp; Mutasi PURCHASE_RETURN_OUT)
            </h2>
            <span className="text-xs font-bold tabular-nums text-primary">
              Estimasi Nilai Retur: {formatRupiah(returnPreviewTotal.toFixed(2))}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Pilih Faktur Pembelian">
              <Select
                value={selectedInvoiceId}
                onChange={(e) => {
                  setSelectedInvoiceId(e.target.value);
                  setQtyMap({});
                }}
              >
                {returnableInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceCode} — {inv.supplierName} ({inv.invoiceDate})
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
            <Field label="Penyelesaian / Pengembalian">
              <Select
                value={settlementType}
                onChange={(e) =>
                  setSettlementType(e.target.value as ReturnSettlementType)
                }
              >
                <option value={ReturnSettlementType.CREDIT_NOTE}>
                  Potong Utang / Nota Kredit PBF
                </option>
                <option value={ReturnSettlementType.CASH}>
                  Pengembalian Tunai / Kas
                </option>
              </Select>
            </Field>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2">Produk &amp; Batch</th>
                  <th className="px-2.5 py-2 text-right">Bisa Diretur</th>
                  <th className="px-2.5 py-2 text-right">Harga/Satuan</th>
                  <th className="px-2.5 py-2 w-32">Qty Retur</th>
                  <th className="px-2.5 py-2">Alasan Retur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {selectedInvoice.items.map((it) => (
                  <tr key={it.purchaseInvoiceItemId}>
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-foreground">
                        {it.productName}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        Batch {it.batchCode} · ED {it.expireDate}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatIndonesianNumber(it.qtyReturnable, 2)}{" "}
                      {it.packagingUnitLabel}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatRupiah(it.netUnitValue)}
                    </td>
                    <td className="px-2.5 py-2">
                      <DecimalInput
                        dp={2}
                        value={qtyMap[it.purchaseInvoiceItemId] ?? "0"}
                        onChange={(v) =>
                          setQtyMap((prev) => ({
                            ...prev,
                            [it.purchaseInvoiceItemId]: v,
                          }))
                        }
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <Input
                        placeholder="Mendekati ED / Rusak..."
                        value={reasonMap[it.purchaseInvoiceItemId] ?? ""}
                        onChange={(e) =>
                          setReasonMap((prev) => ({
                            ...prev,
                            [it.purchaseInvoiceItemId]: e.target.value,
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
              {submitting ? "Memproses Retur..." : "Simpan Retur Pembelian"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">No. Retur</th>
              <th className="px-3 py-2.5">Faktur Asal</th>
              <th className="px-3 py-2.5">Supplier / Gudang</th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Penyelesaian</th>
              <th className="px-3 py-2.5 text-right">Item</th>
              <th className="px-3 py-2.5 text-right">Total Retur</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {initialReturns.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Belum ada riwayat retur pembelian.
                </td>
              </tr>
            ) : (
              initialReturns.map((r) => (
                <tr key={r.id} className="hover:bg-surface-subtle/80">
                  <td className="px-3 py-2 font-mono font-semibold text-foreground">
                    {r.code}
                  </td>
                  <td className="px-3 py-2 font-mono text-foreground-secondary">
                    {r.invoiceCode}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-foreground">
                      {r.supplierName}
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
                        r.settlementType === ReturnSettlementType.CREDIT_NOTE
                          ? "amber"
                          : "emerald"
                      }
                    >
                      {r.settlementType === ReturnSettlementType.CREDIT_NOTE
                        ? "Nota Kredit"
                        : "Kas Tunai"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.itemCount}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(r.totalValue)}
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
