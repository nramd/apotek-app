import { Plus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { ProcurementStepsBar } from "@/components/purchasing/procurement-steps-bar";
import { PurchaseFilters } from "@/components/purchasing/purchase-filters";
import { PurchaseTable } from "@/components/purchasing/purchase-table";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatRupiah } from "@/lib/currency";
import { purchaseListQuery } from "@/lib/validation/purchasing";
import { getPurchaseWorkspaceSummary } from "@/server/purchasing/queries";

async function PurchaseListContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PURCHASING_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="PURCHASING_MANAGE"
      />
    );
  }
  const [sp, summary] = await Promise.all([
    searchParamsPromise,
    getPurchaseWorkspaceSummary(ctx),
  ]);
  const rawQ = typeof sp.q === "string" ? sp.q : "";
  const rawPm = typeof sp.paymentMethod === "string" ? sp.paymentMethod : "";
  const rawIncludeVoided =
    typeof sp.includeVoided === "string" ? sp.includeVoided : "true";
  const rawPage = typeof sp.page === "string" ? sp.page : "1";

  const parsed = purchaseListQuery.safeParse({
    q: rawQ || undefined,
    paymentMethod: rawPm || undefined,
    includeVoided: rawIncludeVoided !== "false",
    page: rawPage,
  });

  const query = parsed.success
    ? parsed.data
    : { page: 1, pageSize: 25, includeVoided: true };

  return (
    <div className="space-y-4">
      <ProcurementStepsBar active="invoices" openPoCount={summary.openPoCount} />

      {/* Ringkasan Pengadaan & Utang Faktur */}
      <div className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] px-3.5 py-2.5">
          <div>
            <div className="text-[11px] font-medium text-muted-foreground">
              Belanja Bulan Ini ({summary.monthInvoiceCount} faktur)
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
              {formatRupiah(summary.monthTotalValue)}
            </div>
          </div>
        </div>

        <Link
          href="/pembelian?includeVoided=false"
          className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 transition-colors hover:bg-amber-100/70"
        >
          <span className="font-medium text-amber-900">Draft Belum Posting</span>
          <span className="text-sm font-bold tabular-nums text-amber-800">
            {summary.draftCount} faktur
          </span>
        </Link>

        <Link
          href="/keuangan/utang"
          className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 transition-colors hover:bg-rose-100/70"
        >
          <span className="font-medium text-rose-900">Kredit Jatuh Tempo ≤7h</span>
          <span className="text-sm font-bold tabular-nums text-rose-700">
            {summary.creditDueSoonCount} faktur
          </span>
        </Link>

        <Link
          href="/pembelian/pesanan"
          className="flex items-center justify-between rounded-xl border border-border bg-primary-soft/60 px-3.5 py-2.5 transition-colors hover:bg-primary-soft"
        >
          <span className="font-medium text-primary">PO Menunggu Terima</span>
          <span className="text-sm font-bold tabular-nums text-primary">
            {summary.openPoCount} PO
          </span>
        </Link>
      </div>

      <PurchaseFilters
        initialQ={query.q ?? ""}
        initialPaymentMethod={query.paymentMethod ?? ""}
        initialIncludeVoided={query.includeVoided}
      />
      <PurchaseTable query={query} />
    </div>
  );
}

export default function PembelianPage(props: PageProps<"/pembelian">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            Pembelian &amp; Penerimaan Faktur PBF
          </h1>
          <p className="text-xs text-muted-foreground">
            Catat faktur supplier PBF, bentuk batch stok FEFO, hitung pajak &amp; HPP, dan konversi langsung dari Surat Pesanan.
          </p>
        </div>

        <Link
          href="/pembelian/baru"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Terima Faktur Baru
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchaseListContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
