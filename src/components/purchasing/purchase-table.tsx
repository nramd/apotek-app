import { PaymentMethod, PurchaseInvoiceStatus } from "@prisma/client";
import { Eye } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import { getJakartaTodayIso } from "@/lib/pharmacy-semantics";
import type { PurchaseListQuery } from "@/lib/validation/purchasing";
import { listPurchaseInvoices } from "@/server/purchasing/queries";

export async function PurchaseTable({ query }: { query: PurchaseListQuery }) {
  await connection();
  const ctx = await getApotekContext();
  const { items, meta } = await listPurchaseInvoices(ctx, query);
  const todayIso = getJakartaTodayIso();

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
            className="inline-flex h-9 items-center rounded-lg bg-[#177a52] px-3.5 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
          >
            + Terima Faktur Baru
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
        <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
          <thead className="bg-[#f3f5f3] text-left text-[11px] font-bold uppercase tracking-wider text-[#4d5d55]">
            <tr>
              <th className="px-3.5 py-2.5">No. Faktur &amp; PO</th>
              <th className="px-3 py-2.5">Supplier / PBF</th>
              <th className="px-3 py-2.5">Gudang</th>
              <th className="px-3 py-2.5">Tgl Faktur / Terima</th>
              <th className="px-3 py-2.5">Pembayaran &amp; Jatuh Tempo</th>
              <th className="px-3 py-2.5 text-right">Item</th>
              <th className="px-3 py-2.5 text-right">Grand Total</th>
              <th className="px-3.5 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#dfe3e0]">
            {items.map((item) => {
              const isCredit = item.paymentMethod === PaymentMethod.KREDIT;
              const isOverdue =
                isCredit &&
                !item.isVoided &&
                item.status === PurchaseInvoiceStatus.POSTED &&
                item.paymentDueDate <= todayIso;
              return (
                <tr
                  key={item.id}
                  className={
                    item.isVoided
                      ? "bg-rose-50/40 text-[#5b6b63]"
                      : "transition-colors hover:bg-[#f7f8f7]"
                  }
                >
                  <td className="px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/pembelian/${item.id}`}
                        className="font-mono font-semibold text-[#15221c] hover:text-[#177a52]"
                      >
                        {item.invoiceCode}
                      </Link>
                      {item.status === PurchaseInvoiceStatus.DRAFT ? (
                        <Badge tone="amber">DRAFT</Badge>
                      ) : !item.isVoided ? (
                        <Badge tone="emerald">POSTED</Badge>
                      ) : null}
                      {item.isVoided && <Badge tone="rose">VOID</Badge>}
                    </div>
                    {item.poCode && (
                      <p className="mt-0.5 font-mono text-[11px] text-[#5b6b63]">
                        PO: {item.poCode}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-2.5 font-medium text-[#15221c]">
                    {item.supplierName}
                  </td>

                  <td className="px-3 py-2.5 text-[#3f4f47]">
                    {item.warehouseName}
                  </td>

                  <td className="px-3 py-2.5 tabular-nums text-[#3f4f47]">
                    <div>{item.invoiceDate}</div>
                    <div className="text-[11px] text-[#5b6b63]">
                      Terima: {item.suppliedAt}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 tabular-nums">
                    <Badge tone={isCredit ? "amber" : "emerald"}>
                      {item.paymentMethod}
                      {isCredit ? ` ${item.paymentDayTerm}h` : ""}
                    </Badge>
                    {isCredit && (
                      <p
                        className={`mt-0.5 text-[11px] font-medium ${
                          isOverdue ? "text-rose-700" : "text-[#4d5d55]"
                        }`}
                      >
                        JT: {item.paymentDueDate}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right tabular-nums text-[#3f4f47]">
                    {item.itemCount}
                  </td>

                  <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[#15221c]">
                    {formatRupiah(item.grandTotal)}
                  </td>

                  <td className="px-3.5 py-2.5 text-right">
                    <Link
                      href={`/pembelian/${item.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 text-[11px] font-medium text-[#15221c] transition-colors hover:bg-[#eef1ef]"
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      Detail
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination meta={meta} buildHref={buildPageHref} />
    </div>
  );
}
