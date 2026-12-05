import { ArrowLeft, Pill, Printer, RotateCcw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { VoidSaleAction } from "@/components/selling/void-sale-action";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import { getSaleInvoiceDetail } from "@/server/selling/queries";

async function SaleDetailLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();

  let sale;
  try {
    sale = await getSaleInvoiceDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 erp-card p-4">
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-foreground">
              {sale.sysInvoiceCode}
            </span>
            <Badge tone="slate">PIN: {sale.accessCode}</Badge>
            {sale.isVoided ? (
              <Badge tone="rose">VOID</Badge>
            ) : (
              <Badge tone="emerald">LUNAS / SELESAI</Badge>
            )}
          </div>
          <p className="text-muted-foreground">
            Gudang: <span className="font-semibold text-foreground">{sale.warehouseName}</span> ·
            Sesi: <span className="font-mono font-semibold text-foreground">{sale.sessionCode}</span>
            {sale.customerName ? ` · Pasien: ${sale.customerName}` : " · Pelanggan Umum"}
            {sale.physicianName ? ` · Dokter: ${sale.physicianName}` : ""}
          </p>
          {sale.voucherCode && D(sale.voucherDiscount).gt(0) && (
            <p className="font-medium text-status-success">
              Voucher {sale.voucherCode}: -{formatRupiah(sale.voucherDiscount)}
            </p>
          )}
          {sale.isVoided && sale.voidedNotes && (
            <p className="font-medium text-rose-700">
              Alasan Void: {sale.voidedNotes}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Grand Total (Laba Kotor: {formatRupiah(sale.grossProfit)})</p>
            <p className="text-xl font-bold tabular-nums text-primary">
              {formatRupiah(sale.grandTotal)}
            </p>
          </div>
          {!sale.isVoided && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Link
                href={`/penjualan/${sale.id}/struk`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground-secondary hover:bg-surface-subtle"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Struk
              </Link>
              <Link
                href={`/penjualan/${sale.id}/etiket`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground-secondary hover:bg-surface-subtle"
              >
                <Pill className="h-3.5 w-3.5" />
                Cetak Etiket
              </Link>
              <Link
                href={`/penjualan/retur?saleId=${sale.id}`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground-secondary hover:bg-surface-subtle"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Buat Retur
              </Link>
              <VoidSaleAction
                saleId={sale.id}
                sysInvoiceCode={sale.sysInvoiceCode}
              />
            </div>
          )}
        </div>
      </div>

      {/* Item Terjual */}
      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Item Penjualan &amp; HPP Aktual (FEFO)
        </h2>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Produk</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Harga / Kemasan</th>
                <th className="px-3 py-2 text-right">Diskon</th>
                <th className="px-3 py-2 text-right">Subtotal</th>
                <th className="px-3 py-2 text-right">Total HPP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sale.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2 font-semibold text-foreground">
                    {item.productName}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatIndonesianNumber(item.qty, 2)} {item.packagingUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatRupiah(item.priceSellPerPackage)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-rose-700">
                    {formatRupiah(item.subtotalDiscount)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(item.subtotal)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatRupiah(item.cogsTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mutasi FEFO & Pembayaran/Ledger */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="erp-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Mutasi Batch FEFO (StockMutation)
          </h2>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2">Produk &amp; Batch</th>
                  <th className="px-2.5 py-2">Tipe</th>
                  <th className="px-2.5 py-2 text-right">Qty Delta</th>
                  <th className="px-2.5 py-2 text-right">HPP/Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sale.mutations.map((m) => (
                  <tr key={m.id}>
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-foreground">{m.productName}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        Batch {m.batchCode} · ED {m.expireDate}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 font-mono text-[11px]">{m.mutationType}</td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums">
                      {formatIndonesianNumber(m.qtyDelta, 2)}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatRupiah(m.unitCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="erp-card p-4 space-y-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold text-foreground">
              Rincian Pembayaran
            </h2>
            <div className="space-y-1 text-xs">
              {sale.payments.map((p) => (
                <div key={p.id} className="flex justify-between text-foreground-secondary">
                  <span>{p.label}</span>
                  <span className="font-semibold tabular-nums">
                    {formatRupiah(p.amount)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-border pt-1 text-muted-foreground">
                <span>Kembalian</span>
                <span className="font-bold tabular-nums text-primary">
                  {formatRupiah(sale.changeAmount)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-foreground">
              Jurnal Akuntansi (LedgerEntry)
            </h2>
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="min-w-full divide-y divide-border text-xs">
                <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2">Akun</th>
                    <th className="px-2.5 py-2 text-right">Debit</th>
                    <th className="px-2.5 py-2 text-right">Kredit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sale.ledgerEntries.map((l) => (
                    <tr key={l.id}>
                      <td className="px-2.5 py-1.5 font-mono text-[11px] text-foreground-secondary">
                        {l.accountPath}
                      </td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">
                        {formatRupiah(l.debit)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">
                        {formatRupiah(l.credit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function DetailPenjualanPage(props: PageProps<"/penjualan/[id]">) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/penjualan"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface shadow-2xs transition-colors text-foreground-secondary hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Detail Struk Penjualan
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Rincian item, batch FEFO yang dipotong, pembayaran, dan jurnal.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <SaleDetailLoader paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
