"use client";

import { DiscountType, PaymentChannelId } from "@prisma/client";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import type { KasirPosLookups, SaleInvoiceDetail } from "@/server/selling/dto";

function addDaysToIso(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

type B2BLine = {
  productId: string;
  packagingUnitId: string;
  qty: string;
  discountPerPackage: string;
};

export function B2bInvoiceForm({
  lookups,
  todayStr,
}: {
  lookups: KasirPosLookups;
  todayStr: string;
}) {
  const router = useRouter();
  const availableProducts = useMemo(
    () => lookups.products.filter((p) => D(p.stockTotalBase).gt(0)),
    [lookups.products],
  );
  const firstProd = availableProducts[0] ?? lookups.products[0];
  const firstUnit =
    firstProd?.units.find((u) => u.isDefault) ?? firstProd?.units[0];

  const [customerId, setCustomerId] = useState(lookups.customers[0]?.id ?? "");
  const [extInvoiceCode, setExtInvoiceCode] = useState("");
  const [dayTerm, setDayTerm] = useState(30);
  const [paymentDueDate, setPaymentDueDate] = useState(
    addDaysToIso(todayStr, 30),
  );
  const [priceDiscount, setPriceDiscount] = useState("0");
  const [priceShipping, setPriceShipping] = useState("0");
  const [dpCash, setDpCash] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<B2BLine[]>(
    firstProd && firstUnit
      ? [
          {
            productId: firstProd.id,
            packagingUnitId: firstUnit.id,
            qty: "1",
            discountPerPackage: "0",
          },
        ]
      : [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const productMap = useMemo(
    () => new Map(lookups.products.map((p) => [p.id, p])),
    [lookups.products],
  );
  const customer = useMemo(
    () => lookups.customers.find((c) => c.id === customerId) ?? null,
    [lookups.customers, customerId],
  );

  const computedLines = items.map((line) => {
    const prod = productMap.get(line.productId);
    const unit =
      prod?.units.find((u) => u.id === line.packagingUnitId) ?? prod?.units[0];
    if (!prod || !unit) {
      return { price: D(0), subtotal: D(0), unitLabel: "" };
    }
    const qtyDec = D(line.qty || "0");
    const resolved = resolveSellTierPrice({
      priceSellType: prod.priceSellType,
      unit,
      allUnits: prod.units,
      tiers: prod.tiers,
      qty: qtyDec,
      membershipCode: customer?.membershipCode ?? null,
    });
    const gross = roundMoney(resolved.priceSellPerPackage.mul(qtyDec));
    const disc = roundMoney(D(line.discountPerPackage || "0").mul(qtyDec));
    return {
      price: resolved.priceSellPerPackage,
      subtotal: roundMoney(gross.sub(disc)),
      unitLabel: unit.label,
    };
  });

  const subtotalSum = computedLines.reduce(
    (acc, r) => roundMoney(acc.add(r.subtotal)),
    D(0),
  );
  const grandTotal = roundMoney(
    subtotalSum.sub(D(priceDiscount || "0")).add(D(priceShipping || "0")),
  );
  const dpDec = roundMoney(D(dpCash || "0"));
  const creditAmount = roundMoney(grandTotal.sub(dpDec));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customer) {
      setErrorMsg("Pilih pelanggan / klinik / apotek tujuan faktur kredit.");
      return;
    }
    if (!lookups.cashierSession) {
      setErrorMsg("Buka sesi kasir terlebih dahulu sebelum menerbitkan faktur.");
      return;
    }
    if (creditAmount.lt(0)) {
      setErrorMsg("Uang muka (DP) tidak boleh melebihi Grand Total faktur.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payments = [];
      if (dpDec.gt(0)) {
        payments.push({
          channelId: PaymentChannelId.PETTYCASH,
          label: "Uang Muka (DP Tunai)",
          amount: dpDec.toFixed(2),
        });
      }
      if (creditAmount.gt(0)) {
        payments.push({
          channelId: PaymentChannelId.CREDIT,
          label: `Kredit TOP ${dayTerm} Hari`,
          amount: creditAmount.toFixed(2),
          paymentDueDate,
        });
      }

      const res = await fetch("/api/selling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId: lookups.warehouse.id,
          sessionId: lookups.cashierSession.id,
          extInvoiceCode: extInvoiceCode || null,
          customerId: customer.id,
          discountType: DiscountType.FIXED,
          priceDiscount,
          priceShipping,
          notes: notes || `Faktur B2B / Kredit TOP ${dayTerm} hari`,
          items: items.map((it) => ({
            productId: it.productId,
            packagingUnitId: it.packagingUnitId,
            qty: it.qty,
            discountPerPackage: it.discountPerPackage,
          })),
          payments,
        }),
      });
      const json = (await res.json()) as {
        data?: SaleInvoiceDetail;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menerbitkan faktur B2B.");
        return;
      }
      router.push(`/penjualan/${json.data.id}`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  if (lookups.customers.length === 0 || lookups.products.length === 0) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <AlertTriangle className="mb-1 inline h-4 w-4 text-amber-700" /> Pastikan minimal terdapat 1 pelanggan dan 1 produk aktif.{" "}
        <Link href="/master/kontak/baru" className="font-semibold underline">
          Tambah Pelanggan
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      <section className="erp-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <h2 className="text-sm font-semibold text-foreground">
            1. Pelanggan &amp; Termin Piutang (TOP)
          </h2>
          {customer && (
            <span className="text-xs text-muted-foreground">
              Limit Piutang Pelanggan:{" "}
              <b className="text-primary">
                {formatRupiah(customer.totalReceivableLimit)}
              </b>
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Pelanggan / Klinik / Apotek" className="sm:col-span-2">
            <Select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              {lookups.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.medicalRecordCode}) · Limit{" "}
                  {formatRupiah(c.totalReceivableLimit)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="No. PO Pelanggan (Opsional)">
            <Input
              value={extInvoiceCode}
              onChange={(e) => setExtInvoiceCode(e.target.value)}
              placeholder="PO-KLINIK-001"
              className="font-mono"
            />
          </Field>
          <Field label="Termin (Hari)">
            <Input
              type="number"
              min={0}
              max={365}
              value={dayTerm}
              onChange={(e) => {
                const days = parseInt(e.target.value || "0", 10);
                if (!Number.isNaN(days) && days >= 0) {
                  setDayTerm(days);
                  setPaymentDueDate(addDaysToIso(todayStr, days));
                }
              }}
            />
          </Field>
          <Field label="Jatuh Tempo Pembayaran">
            <Input
              type="date"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate(e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="erp-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            2. Item Faktur (Alokasi Batch FEFO)
          </h2>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              if (!firstProd || !firstUnit) return;
              setItems((prev) => [
                ...prev,
                {
                  productId: firstProd.id,
                  packagingUnitId: firstUnit.id,
                  qty: "1",
                  discountPerPackage: "0",
                },
              ]);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Item
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
              <tr>
                <th className="min-w-[220px] px-2.5 py-2">Produk</th>
                <th className="min-w-[116px] px-2.5 py-2">Satuan</th>
                <th className="px-2.5 py-2 w-24">Qty</th>
                <th className="px-2.5 py-2 text-right">Harga Satuan</th>
                <th className="px-2.5 py-2 w-32">Diskon/Unit</th>
                <th className="px-2.5 py-2 text-right">Subtotal</th>
                <th className="px-2.5 py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((it, idx) => {
                const prod = productMap.get(it.productId);
                const comp = computedLines[idx];
                return (
                  <tr key={idx}>
                    <td className="px-2.5 py-2">
                      <Select
                        value={it.productId}
                        onChange={(e) => {
                          const p = productMap.get(e.target.value);
                          const u =
                            p?.units.find((x) => x.isDefault) ?? p?.units[0];
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? {
                                    ...row,
                                    productId: e.target.value,
                                    packagingUnitId: u?.id ?? "",
                                  }
                                : row,
                            ),
                          );
                        }}
                      >
                        {lookups.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (Stok:{" "}
                            {formatIndonesianNumber(p.stockTotalBase, 0)})
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-2.5 py-2">
                      <Select
                        value={it.packagingUnitId}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? { ...row, packagingUnitId: e.target.value }
                                : row,
                            ),
                          )
                        }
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
                        value={it.qty}
                        onChange={(v) =>
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, qty: v } : row,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatRupiah(comp.price.toFixed(2))}
                    </td>
                    <td className="px-2.5 py-2">
                      <MoneyInput
                        value={it.discountPerPackage}
                        onChange={(v) =>
                          setItems((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? { ...row, discountPerPackage: v }
                                : row,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(comp.subtotal.toFixed(2))}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={items.length <= 1}
                        onClick={() =>
                          setItems((prev) =>
                            prev.filter((_, rIdx) => rIdx !== idx),
                          )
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
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            3. Potongan, Ongkir &amp; Uang Muka
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Diskon Faktur (Rp)">
              <MoneyInput value={priceDiscount} onChange={setPriceDiscount} />
            </Field>
            <Field label="Ongkos Kirim (Rp)">
              <MoneyInput value={priceShipping} onChange={setPriceShipping} />
            </Field>
            <Field label="Uang Muka / DP Tunai">
              <MoneyInput value={dpCash} onChange={setDpCash} />
            </Field>
          </div>
          <Field label="Catatan Faktur">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>

        <div className="erp-card flex flex-col justify-between p-4 text-xs">
          <div className="space-y-2">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal Item</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatRupiah(subtotalSum.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
              <span>Grand Total Faktur</span>
              <span className="tabular-nums text-primary">
                {formatRupiah(grandTotal.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Sisa Piutang (Kredit)</span>
              <span className="font-bold tabular-nums text-amber-700">
                {formatRupiah(creditAmount.toFixed(2))}
              </span>
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/penjualan")}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Memposting..." : "Terbitkan Faktur B2B / Kredit"}
            </Button>
          </div>
        </div>
      </section>
    </form>
  );
}
