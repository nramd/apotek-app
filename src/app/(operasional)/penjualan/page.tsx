import { Eye, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import { saleListQuery } from "@/lib/validation/selling";
import { listSaleInvoices } from "@/server/selling/queries";

async function SalesHistoryLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const parsed = saleListQuery.safeParse({
    q: typeof sp.q === "string" ? sp.q || undefined : undefined,
    page: typeof sp.page === "string" ? sp.page : "1",
    includeVoided: sp.includeVoided !== "false",
  });
  const query = parsed.success
    ? parsed.data
    : { page: 1, pageSize: 25, includeVoided: true };

  const ctx = await getPageApotekContext();
  const { items, meta } = await listSaleInvoices(ctx, query);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Belum ada transaksi penjualan"
        description="Mulai transaksi pertama melalui Kasir POS untuk mencatat penjualan, HPP FEFO, dan mutasi stok keluar."
        action={
          <Link
            href="/kasir"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
          >
            <ShoppingCart className="h-4 w-4" />
            Buka Kasir POS
          </Link>
        }
      />
    );
  }

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/penjualan?${qs}` : "/penjualan";
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
            <tr>
              <th className="px-4 py-3.5">No. Struk & PIN</th>
              <th className="px-4 py-3.5">Sesi & Waktu</th>
              <th className="px-4 py-3.5">Pasien</th>
              <th className="px-4 py-3.5">Metode Bayar</th>
              <th className="px-4 py-3.5 text-right">Item</th>
              <th className="px-4 py-3.5 text-right">Total Tagihan</th>
              <th className="px-4 py-3.5 text-right">HPP (FEFO)</th>
              <th className="px-4 py-3.5 text-right">Laba Kotor</th>
              <th className="px-4 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => {
              const profit = D(item.grandTotal).sub(D(item.totalCogs));
              return (
                <tr
                  key={item.id}
                  className={item.isVoided ? "bg-rose-50/40 text-muted-foreground" : "hover:bg-surface-subtle/80"}
                >
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/penjualan/${item.id}`}
                        className="font-mono font-semibold text-foreground hover:text-heading"
                      >
                        {item.sysInvoiceCode}
                      </Link>
                      {item.isVoided && <Badge tone="rose">VOID</Badge>}
                    </div>
                    <p className="font-mono text-[10px] text-quiet">
                      PIN: {item.accessCode}
                    </p>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    <div className="font-mono">{item.sessionCode}</div>
                    <div className="text-[11px] text-quiet">
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      }).format(new Date(item.userCreatedAt))}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-foreground-secondary">
                    {item.customerName ?? (
                      <span className="text-quiet">Umum</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-foreground-secondary">{item.paymentSummary}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{item.itemCount}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(item.grandTotal)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatRupiah(item.totalCogs)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-primary">
                    {formatRupiah(profit.toFixed(2))}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Link
                      href={`/penjualan/${item.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                    >
                      <Eye className="h-3 w-3" />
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

export default function RiwayatPenjualanPage(props: PageProps<"/penjualan">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Riwayat Transaksi Penjualan (POS)
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Pantau omzet, HPP aktual per batch FEFO, laba kotor, dan pembatalan struk.
          </p>
        </div>

        <Link
          href="/kasir"
          className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
        >
          <ShoppingCart className="h-4 w-4" />
          Buka Kasir POS
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <SalesHistoryLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
