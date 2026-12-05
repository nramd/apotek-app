"use client";

import { Percent, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/switch";
import {
  EmptyState,
  SortableTh,
  TableContainer,
} from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import type { ProductPromoDto } from "@/server/promo/dto";
import type { PromoProductLookupDto } from "@/server/promo/lookups";

export function DiscountManager({
  initialPromos,
  products,
  todayWib,
  defaultEndWib,
}: {
  initialPromos: ProductPromoDto[];
  products: PromoProductLookupDto[];
  todayWib: string;
  defaultEndWib: string;
}) {
  const router = useRouter();
  const [promos, setPromos] = useState<ProductPromoDto[]>(initialPromos);
  const [showForm, setShowForm] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [packagingUnitId, setPackagingUnitId] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(
    "PERCENT",
  );
  const [discountValue, setDiscountValue] = useState("");
  const [minQty, setMinQty] = useState("1");
  const [startsAt, setStartsAt] = useState(todayWib);
  const [endsAt, setEndsAt] = useState(defaultEndWib);
  const [quota, setQuota] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId),
    [products, productId],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/promo/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          productId,
          packagingUnitId: packagingUnitId || null,
          discountType,
          discountValue: discountValue.trim(),
          minQty: minQty.trim() || "1",
          startsAt,
          endsAt,
          quota: quota.trim() ? Number(quota.trim()) : null,
          isActive: true,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal menyimpan promo produk.",
        });
        return;
      }

      const created = json.data as ProductPromoDto;
      setPromos((prev) => [created, ...prev]);
      setCode("");
      setName("");
      setPackagingUnitId("");
      setDiscountValue("");
      setMinQty("1");
      setQuota("");
      setNotes("");
      setShowForm(false);
      setFeedback({
        type: "success",
        text: `Promo "${created.name}" (${created.code}) berhasil dibuat.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat menyimpan promo produk.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(promo: ProductPromoDto) {
    setTogglingId(promo.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/promo/discounts/${promo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !promo.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal memperbarui status promo.",
        });
        return;
      }
      const updated = json.data as ProductPromoDto;
      setPromos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat memperbarui status.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  const activeCount = promos.filter((p) => p.isActive).length;
  const totalUsed = promos.reduce((acc, p) => acc + p.usedCount, 0);

  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(promos, {
    name: (p) => p.name,
    product: (p) => p.productName,
    period: (p) => p.endsAt,
    status: (p) => p.isActive,
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Total Diskon Produk
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {promos.length}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Promo Aktif
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-success">
            {activeCount}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Total Pemakaian Promo
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {totalUsed} kali
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Promo produk aktif diterapkan otomatis di Kasir POS ketika kuantitas pembelian memenuhi batas minimal.
        </p>
        <Button
          variant={showForm ? "secondary" : "primary"}
          size="sm"
          onClick={() => setShowForm((v) => !v)}
          disabled={products.length === 0}
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form" : "Buat Diskon Produk"}
        </Button>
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

      {showForm && (
        <form onSubmit={handleSubmit} className="erp-card space-y-4 p-4">
          <div className="flex items-center gap-2 border-b border-border pb-2.5">
            <Percent className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold text-heading">
              Form Diskon Produk Baru
            </h2>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Kode Promo" required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="DISC-VITC-15"
                required
              />
            </Field>
            <Field label="Nama Promo" required className="md:col-span-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Diskon Spesial Beli 2 Strip"
                required
              />
            </Field>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Produk" required>
              <Select
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setPackagingUnitId("");
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.sku ? ` (${p.sku})` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kemasan Berlaku" hint="Kosongkan untuk berlaku pada semua kemasan produk">
              <Select
                value={packagingUnitId}
                onChange={(e) => setPackagingUnitId(e.target.value)}
              >
                <option value="">Semua Kemasan</option>
                {(selectedProduct?.units ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({formatRupiah(u.regularUnitPrice)})
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            <Field label="Tipe Diskon" required>
              <Select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as "PERCENT" | "FIXED")
                }
              >
                <option value="PERCENT">Persentase (%)</option>
                <option value="FIXED">Nominal (Rp / unit)</option>
              </Select>
            </Field>
            <Field
              label={discountType === "PERCENT" ? "Diskon (%)" : "Potongan (Rp)"}
              required
            >
              <Input
                type="number"
                min="0.01"
                max={discountType === "PERCENT" ? "100" : undefined}
                step="any"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === "PERCENT" ? "10" : "2000"}
                required
              />
            </Field>
            <Field label="Minimal Qty" required>
              <Input
                type="number"
                min="0.01"
                step="any"
                value={minQty}
                onChange={(e) => setMinQty(e.target.value)}
                required
              />
            </Field>
            <Field label="Mulai Berlaku" required>
              <Input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
              />
            </Field>
            <Field label="Berakhir" required>
              <Input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Kuota Pemakaian (Opsional)">
              <Input
                type="number"
                min="1"
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
                placeholder="Tanpa batas"
              />
            </Field>
            <Field label="Catatan (Opsional)" className="md:col-span-2">
              <Textarea
                rows={1}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan promo untuk kasir..."
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Diskon Produk"}
            </Button>
          </div>
        </form>
      )}

      {promos.length === 0 ? (
        <EmptyState
          title="Belum ada diskon produk"
          description="Tambahkan promo diskon produk otomatis berbasis persentase atau nominal potongan per item."
        />
      ) : (
        <TableContainer>
          <table className="min-w-full divide-y divide-border text-[13px]">
            <thead className="border-b border-border bg-surface">
              <tr>
                <SortableTh
                  label="Promo"
                  active={sortKey === "name"}
                  direction={sortDir}
                  onClick={() => toggleSort("name")}
                />
                <SortableTh
                  label="Produk & Kemasan"
                  active={sortKey === "product"}
                  direction={sortDir}
                  onClick={() => toggleSort("product")}
                />
                <th className="px-4 py-3.5 text-left text-[13px] font-semibold text-foreground-secondary">
                  Besaran Diskon
                </th>
                <SortableTh
                  label="Periode & Kuota"
                  active={sortKey === "period"}
                  direction={sortDir}
                  onClick={() => toggleSort("period")}
                />
                <SortableTh
                  label="Status"
                  active={sortKey === "status"}
                  direction={sortDir}
                  onClick={() => toggleSort("status")}
                />
                <th className="px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                  Aktif
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {sortedItems.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-surface-subtle/70">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono text-[11px] font-bold text-primary">
                      {p.code}
                    </div>
                    <div className="font-semibold text-foreground">{p.name}</div>
                    {p.notes && (
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {p.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-medium text-foreground">
                      {p.productName}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {p.packagingUnitLabel ?? "Semua Kemasan"} · Min. Qty{" "}
                      {formatIndonesianNumber(p.minQty, 2)}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top font-semibold text-status-success">
                    {p.discountType === "PERCENT"
                      ? `${formatIndonesianNumber(p.discountValue, 2)}%`
                      : `${formatRupiah(p.discountValue)} / unit`}
                  </td>
                  <td className="px-4 py-3.5 align-top text-muted-foreground">
                    <div className="tabular-nums">
                      {p.startsAt} s/d {p.endsAt}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      Terpakai: {p.usedCount} / {p.quota ?? "∞"}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <StatusPill active={p.isActive} />
                  </td>
                  <td className="px-4 py-3.5 align-top text-right">
                    <div className="inline-flex items-center justify-end">
                      <Switch
                        size="sm"
                        aria-label={`Ubah status promo ${p.name}`}
                        checked={p.isActive}
                        disabled={togglingId === p.id}
                        onCheckedChange={() => void handleToggle(p)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableContainer>
      )}
    </div>
  );
}
