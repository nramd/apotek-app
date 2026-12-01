import { PaymentMethod, PurchaseInvoiceStatus } from "@prisma/client";
import { Eye } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import type { PurchaseListQuery } from "@/lib/validation/purchasing";
import { listPurchaseInvoices } from "@/server/purchasing/queries";

export async function PurchaseTable({ query }: { query: PurchaseListQuery }) {
  await connection();
  const ctx = await getApotekContext();
  const { items, meta } = await listPurchaseInvoices(ctx, query);

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (query.paymentMethod) params.set("paymentMethod", query.paymentMethod);
    if (!query.includeVoided) params.set("includeVoided", "false");
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/pembelian?${qs}` : "/pembelian";
  };

  if (items.length === 0) {
    return (
      <EmptyState
        title="Belum ada faktur pembelian"
        description="Catat penerimaan faktur supplier untuk menambah batch stok FEFO, riwayat harga beli, dan jurnal persediaan."
        action={
          <Link
            href="/pembelian/baru"
            className="inline-flex h-9 items-center rounded-lg bg-primary shadow-xs transition-colors px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            + Terima Faktur Baru
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">No. Faktur & PO</th>
              <th className="px-3 py-2.5">Supplier / PBF</th>
              <th className="px-3 py-2.5">Gudang</th>
              <th className="px-3 py-2.5">Tgl Faktur / Terima</th>
              <th className="px-3 py-2.5">Pembayaran & Jatuh Tempo</th>
              <th className="px-3 py-2.5 text-right">Item</th>
              <th className="px-3 py-2.5 text-right">Grand Total</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr
                key={item.id}
                className={item.isVoided ? "bg-rose-50/40 text-slate-500" : "hover:bg-slate-50/80"}
              >
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/pembelian/${item.id}`}
                      className="font-mono font-semibold text-slate-900 hover:text-heading"
                    >
                      {item.invoiceCode}
                    </Link>
                    {item.status === PurchaseInvoiceStatus.DRAFT && (
                      <Badge tone="amber">DRAFT</Badge>
                    )}
                    {item.isVoided && <Badge tone="rose">VOID</Badge>}
                  </div>
                  {item.poCode && (
                    <p className="font-mono text-[11px] text-slate-400">
                      PO: {item.poCode}
                    </p>
                  )}
                </td>

                <td className="px-3 py-2 font-medium text-slate-800">
                  {item.supplierName}
                </td>

                <td className="px-3 py-2 text-slate-600">{item.warehouseName}</td>

                <td className="px-3 py-2 tabular-nums text-slate-600">
                  <div>{item.invoiceDate}</div>
                  <div className="text-[11px] text-slate-400">
                    Terima: {item.suppliedAt}
                  </div>
                </td>

                <td className="px-3 py-2 tabular-nums">
                  <Badge
                    tone={
                      item.paymentMethod === PaymentMethod.KREDIT
                        ? "amber"
                        : "emerald"
                    }
                  >
                    {item.paymentMethod}
                    {item.paymentMethod === PaymentMethod.KREDIT
                      ? ` ${item.paymentDayTerm}h`
                      : ""}
                  </Badge>
                  {item.paymentMethod === PaymentMethod.KREDIT && (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      JT: {item.paymentDueDate}
                    </p>
                  )}
                </td>

                <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                  {item.itemCount}
                </td>

                <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                  {formatRupiah(item.grandTotal)}
                </td>

                <td className="px-3 py-2 text-right">
                  <Link
                    href={`/pembelian/${item.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3 w-3" />
                    Detail
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination meta={meta} buildHref={buildPageHref} />
    </div>
  );
}
