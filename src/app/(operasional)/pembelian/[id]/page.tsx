import { PurchaseInvoiceStatus } from "@prisma/client";
import { ArrowLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PostDraftPurchaseAction } from "@/components/purchasing/post-draft-purchase-action";
import { VoidPurchaseAction } from "@/components/purchasing/void-purchase-action";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { AppError } from "@/lib/api/errors";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { getPurchaseInvoiceDetail } from "@/server/purchasing/queries";

async function PurchaseDetailLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PURCHASING_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="PURCHASING_MANAGE" />;
  }

  let invoice;
  try {
    invoice = await getPurchaseInvoiceDetail(ctx, id);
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
              {invoice.invoiceCode}
            </span>
            {invoice.isVoided ? (
              <Badge tone="rose">VOID</Badge>
            ) : invoice.status === PurchaseInvoiceStatus.DRAFT ? (
              <Badge tone="amber">DRAFT (BELUM MASUK STOK)</Badge>
            ) : (
              <Badge tone="emerald">POSTED / AKTIF</Badge>
            )}
            <Badge tone="slate">{invoice.paymentMethod}</Badge>
          </div>
          <p className="text-muted-foreground">
            Supplier: <span className="font-semibold text-foreground">{invoice.supplierName}</span>{" "}
            · Gudang: <span className="font-semibold text-foreground">{invoice.warehouseName}</span>
            {invoice.poCode ? ` · PO: ${invoice.poCode}` : ""}
          </p>
          <p className="tabular-nums text-muted-foreground">
            Tgl Faktur: {invoice.invoiceDate} · Diterima: {invoice.suppliedAt} · Jatuh Tempo:{" "}
            {invoice.paymentDueDate} ({invoice.paymentDayTerm} hari)
          </p>
          {invoice.isVoided && invoice.voidedNotes && (
            <p className="mt-1 font-medium text-rose-700">
              Alasan Void: {invoice.voidedNotes}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Grand Total</p>
            <p className="text-xl font-bold tabular-nums text-primary">
              {formatRupiah(invoice.grandTotal)}
            </p>
          </div>
          {!invoice.isVoided && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {invoice.status === PurchaseInvoiceStatus.DRAFT ? (
                <PostDraftPurchaseAction
                  invoiceId={invoice.id}
                  invoiceCode={invoice.invoiceCode}
                />
              ) : (
                <Link
                  href={`/pembelian/retur?invoiceId=${invoice.id}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground-secondary hover:bg-surface-subtle"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Buat Retur
                </Link>
              )}
              <VoidPurchaseAction
                invoiceId={invoice.id}
                invoiceCode={invoice.invoiceCode}
              />
            </div>
          )}
        </div>
      </div>

      {invoice.invoiceImagesSrc.length > 0 && (
        <section className="erp-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-foreground">
            Lampiran Foto Faktur
          </h2>
          <div className="flex flex-wrap gap-3">
            {invoice.invoiceImagesSrc.map((src, idx) => (
              <a
                key={src}
                href={src}
                target="_blank"
                rel="noreferrer"
                className="block h-24 w-24 overflow-hidden rounded-lg border border-border bg-surface-subtle hover:opacity-90"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`Foto Faktur ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Item Faktur */}
      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Daftar Item & Batch Lot Terbentuk
        </h2>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Produk</th>
                <th className="px-3 py-2">Batch & ED</th>
                <th className="px-3 py-2 text-right">Qty Beli</th>
                <th className="px-3 py-2 text-right">Konversi Dasar</th>
                <th className="px-3 py-2 text-right">Sisa Lot</th>
                <th className="px-3 py-2 text-right">Harga Beli</th>
                <th className="px-3 py-2 text-right">HPP / Dasar</th>
                <th className="px-3 py-2 text-right">Pajak Baris</th>
                <th className="px-3 py-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <Link
                      href={`/master/produk/${item.productId}`}
                      className="font-semibold text-foreground hover:text-heading"
                    >
                      {item.productName}
                    </Link>
                    {item.sku && (
                      <p className="font-mono text-[11px] text-quiet">
                        {item.sku}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    <div className="font-mono font-semibold text-foreground">
                      {item.batchCode}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      ED: {item.expireDate}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatIndonesianNumber(item.qty, 2)}{" "}
                    {item.packagingUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-primary font-medium">
                    {formatIndonesianNumber(item.baseQty, 2)}{" "}
                    {item.basePackagingUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.lotQtyRemaining !== null
                      ? `${formatIndonesianNumber(item.lotQtyRemaining, 2)} ${item.basePackagingUnitLabel}`
                      : "-"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatRupiah(item.baseValue)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatRupiah(item.cogsValue)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatRupiah(item.lineTaxValue)}
                    {item.taxLabel ? ` (${item.taxPercentage}%)` : ""}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(item.subtotalValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Ringkasan Pajak & Jurnal */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="erp-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Ringkasan Pajak & Total
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Total Produk</span>
              <span className="tabular-nums font-medium text-foreground">
                {formatRupiah(invoice.productTotalValue)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Diskon Faktur</span>
              <span className="tabular-nums text-rose-700">
                - {formatRupiah(invoice.discountValue)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Biaya Tambahan</span>
              <span className="tabular-nums">
                + {formatRupiah(invoice.additionalCostValue)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Cashback</span>
              <span className="tabular-nums text-rose-700">
                - {formatRupiah(invoice.cashbackValue)}
              </span>
            </div>
            {invoice.taxes.map((t) => (
              <div
                key={t.id}
                className="flex justify-between border-t border-border pt-2 text-muted-foreground"
              >
                <span>
                  {t.label} ({t.percentage}%) · DPP {formatRupiah(t.dppValue)}
                </span>
                <span className="tabular-nums font-medium text-foreground">
                  {formatRupiah(t.taxValue)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="erp-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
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
                {invoice.ledgerEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-2.5 py-2">
                      <div className="font-mono text-[11px] text-foreground">
                        {entry.accountPath}
                      </div>
                      {entry.notes && (
                        <div className="text-[10px] text-quiet">
                          {entry.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums font-medium text-foreground">
                      {formatRupiah(entry.debit)}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums font-medium text-foreground">
                      {formatRupiah(entry.credit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function DetailPembelianPage(props: PageProps<"/pembelian/[id]">) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/pembelian"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface shadow-2xs transition-colors text-foreground-secondary hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Detail Faktur Pembelian
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Rincian batch stok FEFO, pajak, jurnal akuntansi, dan pembatalan faktur.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchaseDetailLoader paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
