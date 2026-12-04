"use client";

import { LostSaleReason } from "@prisma/client";
import { AlertCircle, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import type { KasirPosLookups, LostSaleDto } from "@/server/selling/dto";

const REASON_LABELS: Record<LostSaleReason, string> = {
  OUT_OF_STOCK: "Stok Kosong",
  NOT_AVAILABLE: "Produk Belum Tersedia",
  PRICE_TOO_HIGH: "Harga Terlalu Mahal",
  OTHER: "Alasan Lainnya",
};

export function LostSalesManager({
  initialItems,
  summary,
  products,
  customers,
}: {
  initialItems: LostSaleDto[];
  summary: { totalCases: number; totalPotentialValue: string };
  products: KasirPosLookups["products"];
  customers: KasirPosLookups["customers"];
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [productId, setProductId] = useState("");
  const [productName, setProductName] = useState("");
  const [packagingLabel, setPackagingLabel] = useState("Strip");
  const [requestedQty, setRequestedQty] = useState("1");
  const [estimatedUnitPrice, setEstimatedUnitPrice] = useState("0");
  const [reason, setReason] = useState<LostSaleReason>(
    LostSaleReason.OUT_OF_STOCK,
  );
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  function handleSelectMasterProduct(pid: string) {
    setProductId(pid);
    const prod = products.find((p) => p.id === pid);
    if (prod) {
      setProductName(prod.name);
      const u = prod.units.find((x) => x.isDefault) ?? prod.units[0];
      if (u) setPackagingLabel(u.label);
      const t = prod.tiers[0];
      if (t) setEstimatedUnitPrice(t.value);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (productName.trim().length < 2) {
      setFeedback({ type: "err", text: "Nama produk minimal 2 karakter." });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/selling/lost-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: productId || null,
          productName: productName.trim(),
          packagingLabel: packagingLabel || null,
          requestedQty,
          estimatedUnitPrice,
          reason,
          customerId: customerId || null,
          notes: notes || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal mencatat penjualan tertolak.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Catatan penjualan tertolak ${json.data?.code ?? ""} berhasil disimpan.`,
      });
      setProductId("");
      setProductName("");
      setRequestedQty("1");
      setEstimatedUnitPrice("0");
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="erp-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Kasus Penjualan Tertolak
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-heading">
            {summary.totalCases} kasus
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Estimasi Potensi Omzet Hilang
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
            {formatRupiah(summary.totalPotentialValue)}
          </p>
        </div>
        <div className="erp-card flex items-center justify-end p-4">
          <Button type="button" onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showForm ? "Tutup Form" : "Catat Penjualan Tertolak"}
          </Button>
        </div>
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

      {showForm && (
        <form onSubmit={handleSubmit} className="erp-card p-4 space-y-3">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            Catat Permintaan Obat Tertolak (Lost Sales)
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Pilih dari Master Produk (Opsional)">
              <Select
                value={productId}
                onChange={(e) => handleSelectMasterProduct(e.target.value)}
              >
                <option value="">-- Produk Baru / Tidak Terdaftar --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nama Obat / Produk Diminta" required>
              <Input
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Mis. Cefixime 200mg Kapsul"
              />
            </Field>
            <Field label="Satuan">
              <Input
                value={packagingLabel}
                onChange={(e) => setPackagingLabel(e.target.value)}
                placeholder="Strip / Botol / Box"
              />
            </Field>
            <Field label="Qty Diminta">
              <DecimalInput
                dp={2}
                value={requestedQty}
                onChange={setRequestedQty}
              />
            </Field>
            <Field label="Estimasi Harga / Satuan">
              <MoneyInput
                value={estimatedUnitPrice}
                onChange={setEstimatedUnitPrice}
              />
            </Field>
            <Field label="Alasan Tertolak">
              <Select
                value={reason}
                onChange={(e) => setReason(e.target.value as LostSaleReason)}
              >
                {Object.entries(REASON_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Pelanggan (Opsional)">
              <Select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Umum</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Catatan">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Saran untuk pengadaan / PO berikutnya..."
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
              {submitting ? "Menyimpan..." : "Simpan Catatan"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">Kode</th>
              <th className="px-3 py-2.5">Waktu</th>
              <th className="px-3 py-2.5">Produk Diminta</th>
              <th className="px-3 py-2.5">Alasan</th>
              <th className="px-3 py-2.5 text-right">Qty</th>
              <th className="px-3 py-2.5 text-right">Potensi Omzet</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {initialItems.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Belum ada catatan penjualan tertolak.
                </td>
              </tr>
            ) : (
              initialItems.map((it) => (
                <tr key={it.id} className="hover:bg-surface-subtle/80">
                  <td className="px-3 py-2 font-mono font-semibold text-foreground">
                    {it.code}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "short",
                      timeStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(it.occurredAt))}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-foreground">
                      {it.productName}
                    </div>
                    {it.notes && (
                      <div className="text-[10px] text-quiet">
                        {it.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone="amber">{REASON_LABELS[it.reason]}</Badge>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatIndonesianNumber(it.requestedQty, 2)}{" "}
                    {it.packagingLabel ?? ""}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(it.estimatedPotentialValue)}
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
