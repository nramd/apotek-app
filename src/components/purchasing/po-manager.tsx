"use client";

import { PurchaseOrderStatus, PurchaseOrderType } from "@prisma/client";
import {
  FileCheck2,
  Plus,
  Printer,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, pricePerPackage, roundMoney } from "@/lib/decimal";
import type {
  PurchaseFormLookups,
  PurchaseOrderListItem,
} from "@/server/purchasing/dto";

const PO_TYPE_LABEL: Record<PurchaseOrderType, string> = {
  REGULER: "SP Reguler",
  PREKURSOR: "SP Prekursor",
  OOT: "SP OOT (Obat-Obat Tertentu)",
  NARKOTIKA: "SP Narkotika",
  PSIKOTROPIKA: "SP Psikotropika",
};

const PO_STATUS_BADGE: Record<
  PurchaseOrderStatus,
  { label: string; tone: "slate" | "amber" | "emerald" | "rose" | "sky" }
> = {
  DRAFT: { label: "Draft", tone: "slate" },
  SENT: { label: "Terkirim", tone: "sky" },
  PARTIAL_RECEIVED: { label: "Terima Sebagian", tone: "amber" },
  RECEIVED: { label: "Diterima Penuh", tone: "emerald" },
  CANCELLED: { label: "Dibatalkan", tone: "rose" },
};

type PoItemDraft = {
  productId: string;
  packagingUnitId: string;
  qtyOrdered: string;
  estimatedUnitPrice: string;
  notes: string;
};

export function PurchaseOrderManager({
  initialOrders,
  lookups,
  todayStr,
}: {
  initialOrders: PurchaseOrderListItem[];
  lookups: PurchaseFormLookups;
  todayStr: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [filterType, setFilterType] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const defaultWh =
    lookups.warehouses.find((w) => w.isDefault)?.id ??
    lookups.warehouses[0]?.id ??
    "";
  const firstProd = lookups.products[0];
  const firstUnit =
    firstProd?.units.find((u) => !u.isDefault) ?? firstProd?.units[0];

  const [poType, setPoType] = useState<PurchaseOrderType>(
    PurchaseOrderType.REGULER,
  );
  const [supplierId, setSupplierId] = useState(lookups.suppliers[0]?.id ?? "");
  const [warehouseId, setWarehouseId] = useState(defaultWh);
  const [orderDate, setOrderDate] = useState(todayStr);
  const [expectedDate, setExpectedDate] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "SENT">("SENT");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PoItemDraft[]>(
    firstProd && firstUnit
      ? [
          {
            productId: firstProd.id,
            packagingUnitId: firstUnit.id,
            qtyOrdered: "1",
            estimatedUnitPrice: pricePerPackage(
              firstProd.priceBuyRef,
              firstUnit,
            ).toFixed(2),
            notes: "",
          },
        ]
      : [],
  );

  const productMap = useMemo(
    () => new Map(lookups.products.map((p) => [p.id, p])),
    [lookups.products],
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialOrders.filter((po) => {
      if (filterType && po.poType !== filterType) return false;
      if (filterStatus && po.status !== filterStatus) return false;
      if (q) {
        return (
          po.poCode.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [initialOrders, filterType, filterStatus, search]);

  const estimatedTotal = useMemo(() => {
    return items.reduce((acc, it) => {
      try {
        return roundMoney(
          acc.add(D(it.qtyOrdered || "0").mul(D(it.estimatedUnitPrice || "0"))),
        );
      } catch {
        return acc;
      }
    }, D(0));
  }, [items]);

  function addItemRow() {
    if (!firstProd || !firstUnit) return;
    setItems((prev) => [
      ...prev,
      {
        productId: firstProd.id,
        packagingUnitId: firstUnit.id,
        qtyOrdered: "1",
        estimatedUnitPrice: pricePerPackage(
          firstProd.priceBuyRef,
          firstUnit,
        ).toFixed(2),
        notes: "",
      },
    ]);
  }

  function handleProductChange(index: number, nextProductId: string) {
    const prod = productMap.get(nextProductId);
    const unit = prod?.units.find((u) => !u.isDefault) ?? prod?.units[0];
    setItems((prev) =>
      prev.map((it, i) =>
        i === index
          ? {
              ...it,
              productId: nextProductId,
              packagingUnitId: unit?.id ?? "",
              estimatedUnitPrice:
                prod && unit
                  ? pricePerPackage(prod.priceBuyRef, unit).toFixed(2)
                  : "0",
            }
          : it,
      ),
    );
  }

  function handleUnitChange(index: number, nextUnitId: string) {
    const cur = items[index];
    const prod = productMap.get(cur.productId);
    const unit = prod?.units.find((u) => u.id === nextUnitId);
    setItems((prev) =>
      prev.map((it, i) =>
        i === index
          ? {
              ...it,
              packagingUnitId: nextUnitId,
              estimatedUnitPrice:
                prod && unit
                  ? pricePerPackage(prod.priceBuyRef, unit).toFixed(2)
                  : it.estimatedUnitPrice,
            }
          : it,
      ),
    );
  }

  async function handleCreatePo(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/purchasing/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poType,
          supplierId,
          warehouseId,
          orderDate,
          expectedDate: expectedDate || null,
          status,
          notes: notes || null,
          items: items.map((it) => ({
            productId: it.productId,
            packagingUnitId: it.packagingUnitId,
            qtyOrdered: it.qtyOrdered,
            estimatedUnitPrice: it.estimatedUnitPrice,
            notes: it.notes || null,
          })),
        }),
      });
      const json = (await res.json()) as {
        data?: { poCode: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal menyimpan Surat Pesanan.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Surat Pesanan ${json.data?.poCode ?? ""} berhasil dibuat.`,
      });
      setShowForm(false);
      setNotes("");
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusAction(id: string, nextStatus: "SENT" | "CANCELLED") {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/purchasing/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal memperbarui status PO.",
        });
        return;
      }
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 erp-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Cari no. SP atau supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56"
          />
          <Select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-44"
          >
            <option value="">Semua Jenis SP</option>
            {Object.entries(PO_TYPE_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-40"
          >
            <option value="">Semua Status</option>
            {Object.entries(PO_STATUS_BADGE).map(([k, info]) => (
              <option key={k} value={k}>
                {info.label}
              </option>
            ))}
          </Select>
        </div>

        <Button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          disabled={lookups.suppliers.length === 0 || lookups.products.length === 0}
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form PO/SP" : "Buat Surat Pesanan (PO/SP)"}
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

      {showForm && (
        <form onSubmit={handleCreatePo} className="erp-card p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Buat Surat Pesanan (PO / SP Resmi)
            </h2>
            <span className="text-xs font-semibold tabular-nums text-primary">
              Estimasi Total: {formatRupiah(estimatedTotal.toFixed(2))}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Jenis Surat Pesanan">
              <Select
                value={poType}
                onChange={(e) => setPoType(e.target.value as PurchaseOrderType)}
              >
                {Object.entries(PO_TYPE_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Supplier / PBF">
              <Select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                {lookups.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Gudang Tujuan">
              <Select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
              >
                {lookups.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tanggal SP">
              <Input
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
              />
            </Field>
            <Field label="Perkiraan Tiba (Opsional)">
              <Input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
              />
            </Field>
            <Field label="Status Awal">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as "DRAFT" | "SENT")}
              >
                <option value="SENT">Terkirim ke PBF (SENT)</option>
                <option value="DRAFT">Simpan Draft (DRAFT)</option>
              </Select>
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Daftar Produk Dipesan</p>
              <Button type="button" size="sm" variant="secondary" onClick={addItemRow}>
                <Plus className="h-3.5 w-3.5" />
                Tambah Baris
              </Button>
            </div>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2">Produk</th>
                    <th className="px-2.5 py-2">Satuan</th>
                    <th className="px-2.5 py-2 w-28">Qty Pesan</th>
                    <th className="px-2.5 py-2 w-36">Est. Harga Beli</th>
                    <th className="px-2.5 py-2">Catatan</th>
                    <th className="px-2.5 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((it, idx) => {
                    const prod = productMap.get(it.productId);
                    return (
                      <tr key={idx}>
                        <td className="px-2.5 py-2">
                          <Select
                            value={it.productId}
                            onChange={(e) => handleProductChange(idx, e.target.value)}
                          >
                            {lookups.products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-2.5 py-2">
                          <Select
                            value={it.packagingUnitId}
                            onChange={(e) => handleUnitChange(idx, e.target.value)}
                          >
                            {(prod?.units ?? []).map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.label}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-2.5 py-2">
                          <DecimalInput
                            dp={2}
                            value={it.qtyOrdered}
                            onChange={(val) =>
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, qtyOrdered: val } : row,
                                ),
                              )
                            }
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <MoneyInput
                            value={it.estimatedUnitPrice}
                            onChange={(val) =>
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx
                                    ? { ...row, estimatedUnitPrice: val }
                                    : row,
                                ),
                              )
                            }
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <Input
                            placeholder="Opsional..."
                            value={it.notes}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, notes: e.target.value } : row,
                                ),
                              )
                            }
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={items.length <= 1}
                            onClick={() =>
                              setItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Field label="Catatan Surat Pesanan">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan pengiriman / syarat PBF..."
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
              {submitting ? "Menyimpan..." : "Simpan Surat Pesanan"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">No. SP / PO</th>
              <th className="px-3 py-2.5">Jenis SP</th>
              <th className="px-3 py-2.5">Supplier / PBF</th>
              <th className="px-3 py-2.5">Tgl Order & Tiba</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Item</th>
              <th className="px-3 py-2.5 text-right">Est. Total</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredOrders.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-3 py-8 text-center text-xs text-slate-500"
                >
                  Belum ada Surat Pesanan (PO/SP) yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              filteredOrders.map((po) => {
                const st = PO_STATUS_BADGE[po.status];
                const canReceive =
                  po.status === PurchaseOrderStatus.SENT ||
                  po.status === PurchaseOrderStatus.PARTIAL_RECEIVED;
                return (
                  <tr key={po.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {po.poCode}
                      <div className="text-[10px] font-normal text-slate-400">
                        {po.warehouseName}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        tone={
                          po.poType === PurchaseOrderType.NARKOTIKA ||
                          po.poType === PurchaseOrderType.PSIKOTROPIKA
                            ? "purple"
                            : "slate"
                        }
                      >
                        {PO_TYPE_LABEL[po.poType]}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-800">
                      {po.supplierName}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-slate-600">
                      <div>{po.orderDate}</div>
                      {po.expectedDate && (
                        <div className="text-[10px] text-slate-400">
                          Est: {po.expectedDate}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {po.itemCount}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(po.estimatedTotal)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          href={`/pembelian/pesanan/${po.id}/cetak`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3 w-3" />
                          Cetak SP
                        </Link>
                        {po.status === PurchaseOrderStatus.DRAFT && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={busyId === po.id}
                            onClick={() => handleStatusAction(po.id, "SENT")}
                          >
                            <Send className="h-3 w-3" />
                            Kirim
                          </Button>
                        )}
                        {canReceive && (
                          <Link
                            href={`/pembelian/baru?poId=${po.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-primary-hover"
                          >
                            <FileCheck2 className="h-3 w-3" />
                            Terima Faktur
                          </Link>
                        )}
                        {(po.status === PurchaseOrderStatus.DRAFT ||
                          po.status === PurchaseOrderStatus.SENT) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyId === po.id}
                            onClick={() => handleStatusAction(po.id, "CANCELLED")}
                          >
                            <XCircle className="h-3 w-3 text-rose-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
