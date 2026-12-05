"use client";

import { PackagePlus, Plus, Trash2 } from "lucide-react";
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
import { D } from "@/lib/decimal";
import type { ProductBundleDto } from "@/server/promo/dto";
import type { PromoProductLookupDto } from "@/server/promo/lookups";

type ComponentRow = {
  key: string;
  productId: string;
  packagingUnitId: string;
  qty: string;
};

export function BundleManager({
  initialBundles,
  products,
  todayWib,
}: {
  initialBundles: ProductBundleDto[];
  products: PromoProductLookupDto[];
  todayWib: string;
}) {
  const router = useRouter();
  const [bundles, setBundles] = useState<ProductBundleDto[]>(initialBundles);
  const [showForm, setShowForm] = useState(false);

  const firstProduct = products[0];
  const firstUnit =
    firstProduct?.units.find((u) => u.isDefault) ?? firstProduct?.units[0];

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [bundlePrice, setBundlePrice] = useState("");
  const [startsAt, setStartsAt] = useState(todayWib);
  const [endsAt, setEndsAt] = useState("");
  const [quota, setQuota] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<ComponentRow[]>(() =>
    firstProduct && firstUnit
      ? [
          {
            key: "row-1",
            productId: firstProduct.id,
            packagingUnitId: firstUnit.id,
            qty: "1",
          },
        ]
      : [],
  );

  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const estimatedRegularTotal = useMemo(() => {
    let total = D(0);
    for (const row of items) {
      const prod = productMap.get(row.productId);
      const unit = prod?.units.find((u) => u.id === row.packagingUnitId);
      if (unit && Number(row.qty) > 0) {
        total = total.plus(D(unit.regularUnitPrice).mul(D(row.qty)));
      }
    }
    return total;
  }, [items, productMap]);

  const estimatedSavings = useMemo(() => {
    const bp = Number(bundlePrice);
    if (!Number.isFinite(bp) || bp <= 0) return D(0);
    const diff = estimatedRegularTotal.minus(D(bp));
    return diff.gt(0) ? diff : D(0);
  }, [bundlePrice, estimatedRegularTotal]);

  function addComponentRow() {
    if (!firstProduct || !firstUnit) return;
    setItems((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length + 1}`,
        productId: firstProduct.id,
        packagingUnitId: firstUnit.id,
        qty: "1",
      },
    ]);
  }

  function updateRowProduct(key: string, productId: string) {
    const prod = productMap.get(productId);
    const defUnit = prod?.units.find((u) => u.isDefault) ?? prod?.units[0];
    setItems((prev) =>
      prev.map((row) =>
        row.key === key
          ? {
              ...row,
              productId,
              packagingUnitId: defUnit?.id ?? "",
            }
          : row,
      ),
    );
  }

  function updateRowField(
    key: string,
    patch: Partial<Pick<ComponentRow, "packagingUnitId" | "qty">>,
  ) {
    setItems((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function removeRow(key: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (items.length === 0) {
      setFeedback({ type: "error", text: "Tambahkan minimal 1 komponen produk." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/promo/bundles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || null,
          bundlePrice: bundlePrice.trim(),
          startsAt: startsAt.trim() || null,
          endsAt: endsAt.trim() || null,
          quota: quota.trim() ? Number(quota.trim()) : null,
          isActive: true,
          items: items.map((it) => ({
            productId: it.productId,
            packagingUnitId: it.packagingUnitId,
            qty: it.qty.trim(),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal menyimpan paket bundling.",
        });
        return;
      }

      const created = json.data as ProductBundleDto;
      setBundles((prev) => [created, ...prev]);
      setCode("");
      setName("");
      setBundlePrice("");
      setEndsAt("");
      setQuota("");
      setDescription("");
      setShowForm(false);
      setFeedback({
        type: "success",
        text: `Paket "${created.name}" (${created.code}) berhasil dibuat.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat menyimpan paket.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(bundle: ProductBundleDto) {
    setTogglingId(bundle.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/promo/bundles/${bundle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !bundle.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal memperbarui status paket.",
        });
        return;
      }
      const updated = json.data as ProductBundleDto;
      setBundles((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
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

  const activeCount = bundles.filter((b) => b.isActive).length;
  const totalSold = bundles.reduce((acc, b) => acc + b.usedCount, 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Total Paket Bundling
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {bundles.length}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Paket Aktif
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-success">
            {activeCount}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Total Terjual di POS
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {totalSold} paket
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Bundling menggabungkan beberapa produk dalam 1 harga paket khusus dan tetap memotong batch FEFO tiap komponen saat checkout.
        </p>
        <Button
          variant={showForm ? "secondary" : "primary"}
          size="sm"
          onClick={() => setShowForm((v) => !v)}
          disabled={products.length === 0}
        >
          <PackagePlus className="h-4 w-4" />
          {showForm ? "Tutup Form" : "Buat Paket Bundling"}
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
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="text-sm font-bold text-heading">
              Form Paket Bundling Baru
            </h2>
            <span className="text-xs text-muted-foreground">
              Estimasi Normal: <strong>{formatRupiah(estimatedRegularTotal.toFixed(2))}</strong>
              {estimatedSavings.gt(0) && (
                <span className="ml-2 text-status-success">
                  (Hemat {formatRupiah(estimatedSavings.toFixed(2))})
                </span>
              )}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Kode Paket" required hint="Huruf kapital, angka, '-' atau '_'">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="PKT-FLU-01"
                required
              />
            </Field>
            <Field label="Nama Paket" required className="md:col-span-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Paket Hemat Reda Flu & Vitamin"
                required
              />
            </Field>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Harga Paket (Rp)" required>
              <Input
                type="number"
                min="1"
                step="any"
                value={bundlePrice}
                onChange={(e) => setBundlePrice(e.target.value)}
                placeholder="25000"
                required
              />
            </Field>
            <Field label="Mulai Berlaku">
              <Input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field label="Berakhir (Opsional)">
              <Input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
            <Field label="Kuota Paket (Opsional)">
              <Input
                type="number"
                min="1"
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
                placeholder="Tanpa batas"
              />
            </Field>
          </div>

          <Field label="Deskripsi Singkat (Opsional)">
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan manfaat atau aturan paket untuk kasir..."
            />
          </Field>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-foreground-secondary">
                Komponen Produk Dalam Paket
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addComponentRow}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Komponen
              </Button>
            </div>

            <div className="space-y-2 rounded-lg border border-border bg-surface-subtle/70 p-3">
              {items.map((row) => {
                const prod = productMap.get(row.productId);
                const unit = prod?.units.find((u) => u.id === row.packagingUnitId);
                const estLine =
                  unit && Number(row.qty) > 0
                    ? D(unit.regularUnitPrice).mul(D(row.qty))
                    : D(0);

                return (
                  <div
                    key={row.key}
                    className="grid items-end gap-2 sm:grid-cols-[1fr_180px_100px_120px_36px]"
                  >
                    <Field label="Produk">
                      <Select
                        value={row.productId}
                        onChange={(e) => updateRowProduct(row.key, e.target.value)}
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                            {p.sku ? ` (${p.sku})` : ""}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Kemasan">
                      <Select
                        value={row.packagingUnitId}
                        onChange={(e) =>
                          updateRowField(row.key, {
                            packagingUnitId: e.target.value,
                          })
                        }
                      >
                        {(prod?.units ?? []).map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label} ({formatRupiah(u.regularUnitPrice)})
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Qty">
                      <Input
                        type="number"
                        min="0.01"
                        step="any"
                        value={row.qty}
                        onChange={(e) =>
                          updateRowField(row.key, { qty: e.target.value })
                        }
                        required
                      />
                    </Field>
                    <div className="pb-2 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                      {formatRupiah(estLine.toFixed(2))}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeRow(row.key)}
                      disabled={items.length <= 1}
                      aria-label="Hapus komponen"
                      className="h-9 px-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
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
              {submitting ? "Menyimpan..." : "Simpan Paket Bundling"}
            </Button>
          </div>
        </form>
      )}

      {bundles.length === 0 ? (
        <EmptyState
          title="Belum ada paket bundling"
          description="Buat paket bundling untuk menjual beberapa item sekaligus dengan harga spesial di Kasir POS."
        />
      ) : (
        <BundleTable
          bundles={bundles}
          togglingId={togglingId}
          onToggle={(b) => void handleToggle(b)}
        />
      )}
    </div>
  );
}

function BundleTable({
  bundles,
  togglingId,
  onToggle,
}: {
  bundles: ProductBundleDto[];
  togglingId: string | null;
  onToggle: (bundle: ProductBundleDto) => void;
}) {
  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(bundles, {
    name: (b) => b.name,
    price: (b) => Number(b.bundlePrice),
    status: (b) => b.isActive,
  });

  return (
    <TableContainer>
      <table className="min-w-full divide-y divide-border text-[13px]">
        <thead className="border-b border-border bg-surface">
          <tr>
            <SortableTh
              label="Paket"
              active={sortKey === "name"}
              direction={sortDir}
              onClick={() => toggleSort("name")}
            />
            <th className="px-4 py-3.5 text-left text-[13px] font-semibold text-foreground-secondary">
              Komponen
            </th>
            <SortableTh
              label="Harga Paket"
              align="right"
              active={sortKey === "price"}
              direction={sortDir}
              onClick={() => toggleSort("price")}
            />
            <th className="px-4 py-3.5 text-left text-[13px] font-semibold text-foreground-secondary">
              Periode &amp; Kuota
            </th>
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
          {sortedItems.map((b) => (
            <tr key={b.id} className="transition-colors hover:bg-surface-subtle/70">
              <td className="px-4 py-3.5 align-top">
                <div className="font-mono text-[11px] font-bold text-primary">
                  {b.code}
                </div>
                <div className="font-semibold text-foreground">{b.name}</div>
                {b.description && (
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {b.description}
                  </div>
                )}
              </td>
              <td className="px-4 py-3.5 align-top">
                <ul className="space-y-0.5 text-foreground-secondary">
                  {b.items.map((it) => (
                    <li key={it.id}>
                      <span className="font-semibold">
                        {formatIndonesianNumber(it.qty, 2)} {it.packagingUnitLabel}
                      </span>{" "}
                      {it.productName}
                    </li>
                  ))}
                </ul>
              </td>
              <td className="px-4 py-3.5 align-top text-right tabular-nums">
                <div className="font-bold text-foreground">
                  {formatRupiah(b.bundlePrice)}
                </div>
                <div className="text-[11px] text-quiet line-through">
                  {formatRupiah(b.regularTotal)}
                </div>
                {D(b.savingsAmount).gt(0) && (
                  <div className="text-[11px] font-semibold text-status-success">
                    Hemat {formatRupiah(b.savingsAmount)}
                  </div>
                )}
              </td>
              <td className="px-4 py-3.5 align-top text-muted-foreground">
                <div className="tabular-nums">
                  {b.startsAt ?? "Kapan saja"} s/d {b.endsAt ?? "Seterusnya"}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  Terpakai: {b.usedCount} / {b.quota ?? "∞"}
                </div>
              </td>
              <td className="px-4 py-3.5 align-top">
                <StatusPill active={b.isActive} />
              </td>
              <td className="px-4 py-3.5 align-top text-right">
                <div className="inline-flex items-center justify-end">
                  <Switch
                    size="sm"
                    aria-label={`Ubah status paket ${b.name}`}
                    checked={b.isActive}
                    disabled={togglingId === b.id}
                    onCheckedChange={() => onToggle(b)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableContainer>
  );
}
