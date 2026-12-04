import {
  AlertTriangle,
  ArrowRight,
  Clock3,
  Download,
  FileCheck2,
  Flame,
  Package,
  PackagePlus,
  ShoppingBag,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import {
  Badge,
  DrugClassBadge,
  ExpiryBadge,
  StockStatusBadge,
} from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext, getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import {
  getMutationTypeMeta,
  getReportPeriodPresets,
} from "@/lib/pharmacy-semantics";
import {
  getFinancialProfitLossReport,
  getPurchaseReport,
  getReportOperationalSnapshot,
  getSalesProfitReport,
  getSipnapReport,
  getStockAndEdReport,
  getStockCardReport,
} from "@/server/reports/queries";

type ReportTab =
  | "laba-rugi"
  | "penjualan"
  | "pembelian"
  | "kartu-stok"
  | "stok-ed"
  | "sipnap";

function parseReportTab(raw: string | string[] | undefined): ReportTab {
  if (
    raw === "penjualan" ||
    raw === "pembelian" ||
    raw === "kartu-stok" ||
    raw === "stok-ed" ||
    raw === "sipnap"
  ) {
    return raw;
  }
  return "laba-rugi";
}

function ExportButtons({
  type,
  from,
  to,
  extraQuery = "",
}: {
  type: "laba-rugi" | "penjualan" | "pembelian" | "kartu-stok" | "stok-ed";
  from: string;
  to: string;
  extraQuery?: string;
}) {
  const qs = `type=${type}&from=${from}&to=${to}${extraQuery}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={`/api/reports/export?${qs}&format=csv`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Export CSV
      </a>
      <a
        href={`/api/reports/export?${qs}&format=xls`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary-border bg-primary-soft px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-[#fdfcfa]"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Export Excel (.xls)
      </a>
    </div>
  );
}

async function ReportContentLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "REPORTS_FINANCIAL")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="REPORTS_FINANCIAL"
      />
    );
  }
  const sp = await searchParamsPromise;
  const tab = parseReportTab(sp.tab);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const monthStart = `${todayStr.slice(0, 7)}-01`;

  const from =
    typeof sp.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)
      ? sp.from
      : monthStart;
  const to =
    typeof sp.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)
      ? sp.to
      : todayStr;
  const warehouseId =
    typeof sp.warehouseId === "string" && sp.warehouseId ? sp.warehouseId : null;
  const productId =
    typeof sp.productId === "string" && sp.productId ? sp.productId : null;

  const snapshot = await getReportOperationalSnapshot(ctx);
  const presets = getReportPeriodPresets(todayStr);

  const tabs: { key: ReportTab; label: string }[] = [
    { key: "laba-rugi", label: "Laba-Rugi Keuangan" },
    { key: "penjualan", label: "Penjualan" },
    { key: "pembelian", label: "Pembelian" },
    { key: "kartu-stok", label: "Kartu Stok" },
    { key: "stok-ed", label: "Stok Minimum & ED" },
    { key: "sipnap", label: "Pelaporan SIPNAP" },
  ];

  return (
    <div className="space-y-4">
      {/* Strip Snapshot Operasional & Peringatan Lintas Modul */}
      <section
        aria-label="Snapshot Aset & Peringatan Operasional"
        className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4"
      >
        <Link
          href="/dashboard/persediaan"
          className="flex items-center justify-between rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-subtle"
        >
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Package className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Aset Stok Aktif (HPP)
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
              {formatRupiah(snapshot.totalStockAssetValue)}
            </div>
          </div>
          <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
            {snapshot.activeBatchCount} batch
          </span>
        </Link>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-900">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
              Defecta / Stok Minimum
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-rose-800">
              {snapshot.lowStockCount} SKU ({snapshot.outOfStockCount} habis)
            </div>
          </div>
          <Link
            href="/analisis/defecta"
            className="inline-flex h-7 shrink-0 items-center rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-[#fdfcfa] hover:bg-primary-hover"
          >
            Buat PO
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
              <Clock3 className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              Batch ED &le; 90 Hari
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-amber-900">
              {snapshot.expiring90DaysCount} lot · {formatRupiah(snapshot.expiring90DaysValue)}
            </div>
          </div>
          <Link
            href="/persediaan/kadaluarsa"
            className="inline-flex h-7 shrink-0 items-center rounded-lg border border-amber-400 bg-surface px-2.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
          >
            Kelola ED
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] px-3.5 py-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <FileCheck2 className="h-3.5 w-3.5 text-[#0369a1]" aria-hidden="true" />
              PO PBF Terbuka
            </div>
            <div className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
              {snapshot.openPoCount} PO aktif
            </div>
          </div>
          <Link
            href="/pembelian/pesanan"
            className="inline-flex h-7 shrink-0 items-center rounded-lg border border-border-strong bg-surface-subtle px-2.5 text-[11px] font-semibold text-foreground hover:bg-muted"
          >
            Daftar PO
          </Link>
        </div>
      </section>

      {/* Toolbar Tab + Filter Periode */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-3">
        <nav
          aria-label="Pilih Tab Laporan"
          className="inline-flex flex-wrap rounded-lg border border-border bg-muted p-0.5 text-xs"
        >
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <Link
                key={t.key}
                href={`/laporan?tab=${t.key}&from=${from}&to=${to}`}
                className={`rounded-md px-3 py-1.5 font-semibold transition-colors ${
                  active
                    ? "bg-primary text-[#fdfcfa]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex flex-wrap items-center gap-1">
            {presets.map((p) => {
              const active = p.from === from && p.to === to;
              return (
                <Link
                  key={p.id}
                  href={`/laporan?tab=${tab}&from=${p.from}&to=${p.to}${
                    warehouseId ? `&warehouseId=${warehouseId}` : ""
                  }${productId ? `&productId=${productId}` : ""}`}
                  className={`inline-flex h-7 items-center rounded-md px-2 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-primary-soft text-primary border border-primary/40"
                      : "border border-border-strong bg-surface-subtle text-foreground-secondary hover:bg-muted"
                  }`}
                >
                  {p.label}
                </Link>
              );
            })}
          </div>

          <form className="flex items-center gap-1.5" method="get">
            <input type="hidden" name="tab" value={tab} />
            {warehouseId && (
              <input type="hidden" name="warehouseId" value={warehouseId} />
            )}
            {productId && (
              <input type="hidden" name="productId" value={productId} />
            )}
            <input
              type="date"
              name="from"
              defaultValue={from}
              aria-label="Dari tanggal"
              className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground"
            />
            <span className="text-quiet">s/d</span>
            <input
              type="date"
              name="to"
              defaultValue={to}
              aria-label="Sampai tanggal"
              className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground"
            />
            <button
              type="submit"
              className="h-8 cursor-pointer rounded-lg bg-primary px-3 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
            >
              Terapkan
            </button>
          </form>
        </div>
      </div>

      {tab === "laba-rugi" && (
        <ProfitLossSection ctx={ctx} from={from} to={to} />
      )}
      {tab === "penjualan" && (
        <SalesProfitSection ctx={ctx} from={from} to={to} />
      )}
      {tab === "pembelian" && (
        <PurchaseSection ctx={ctx} from={from} to={to} />
      )}
      {tab === "kartu-stok" && (
        <StockCardSection
          ctx={ctx}
          from={from}
          to={to}
          warehouseId={warehouseId}
          productId={productId}
        />
      )}
      {tab === "stok-ed" && (
        <StockEdSection ctx={ctx} from={from} to={to} />
      )}
      {tab === "sipnap" && <SipnapSection ctx={ctx} from={from} to={to} />}
    </div>
  );
}

async function ProfitLossSection({
  ctx,
  from,
  to,
}: {
  ctx: Awaited<ReturnType<typeof getApotekContext>>;
  from: string;
  to: string;
}) {
  const pl = await getFinancialProfitLossReport(ctx, from, to);
  const netPositive = D(pl.netProfit).gte(0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Laporan laba-rugi gabungan penjualan bersih, HPP batch FEFO, beban operasional Buku Kas, biaya MDR, serta kerugian pemusnahan ED.
        </p>
        <ExportButtons type="laba-rugi" from={from} to={to} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Pendapatan Bersih ({pl.transactionCount} trx)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
            {formatRupiah(pl.netSalesRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Laba Kotor (Margin {pl.grossMarginPercent}%)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-status-success">
            {formatRupiah(pl.grossProfit)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total Beban, MDR &amp; ED
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-rose-700">
            {formatRupiah(
              D(pl.operatingExpenses)
                .add(D(pl.mdrFees))
                .add(D(pl.expiredDisposalLoss))
                .toFixed(2),
            )}
          </p>
        </div>
        <div className="rounded-xl bg-slab p-4 text-slab-ink shadow-[0_8px_24px_-12px_rgba(24,25,29,0.35)]">
          <p className="text-[11px] font-medium text-slab-muted">
            Laba Bersih (Margin {pl.netMarginPercent}%)
          </p>
          <p
            className={`mt-1 text-[22px] font-bold leading-tight tabular-nums ${
              netPositive ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {formatRupiah(pl.netProfit)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="space-y-2 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4 text-xs">
          <h2 className="border-b border-border pb-2 text-sm font-bold text-foreground">
            Ikhtisar Laporan Laba-Rugi ({pl.from} s/d {pl.to})
          </h2>
          <div className="divide-y divide-border">
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Omzet Penjualan Bruto</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatRupiah(pl.grossSalesRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                (-) Diskon Item, Faktur &amp; Voucher
              </span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.invoiceAndVoucherDiscount)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">(-) Retur Penjualan</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.salesReturnTotal)}
              </span>
            </div>
            <div className="flex justify-between py-2 font-bold text-foreground">
              <span>Pendapatan Penjualan Bersih</span>
              <span className="tabular-nums">
                {formatRupiah(pl.netSalesRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                (-) HPP Aktual FEFO (Neto Retur)
              </span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.netCogs)}
              </span>
            </div>
            <div className="flex justify-between rounded-md bg-status-success-soft px-2.5 py-2 font-bold text-status-success">
              <span>Laba Kotor ({pl.grossMarginPercent}%)</span>
              <span className="tabular-nums">{formatRupiah(pl.grossProfit)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                (+) Pendapatan Lain-Lain (Buku Kas)
              </span>
              <span className="tabular-nums text-status-success">
                +{formatRupiah(pl.otherIncome)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                (-) Beban Operasional (Buku Kas)
              </span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.operatingExpenses)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                (-) Biaya MDR Kanal Pembayaran
              </span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.mdrFees)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                (-) Kerugian Pemusnahan Barang ED
              </span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.expiredDisposalLoss)}
              </span>
            </div>
            <div className="flex justify-between rounded-lg bg-slab px-3 py-2.5 text-sm font-bold text-[#fdfcfa]">
              <span>Laba Bersih ({pl.netMarginPercent}%)</span>
              <span
                className={`tabular-nums ${
                  netPositive ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {formatRupiah(pl.netProfit)}
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-bold text-foreground">
              Rincian Beban Operasional
            </h2>
            <Link
              href="/keuangan/buku-kas"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Buku Kas &rarr;
            </Link>
          </div>
          {pl.expenseBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-quiet">
              Belum ada catatan beban operasional pada periode ini.
            </p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {pl.expenseBreakdown.map((e) => (
                <div
                  key={e.category}
                  className="flex items-center justify-between py-2"
                >
                  <span className="text-foreground-secondary">
                    {e.category}{" "}
                    <span className="text-[11px] tabular-nums text-quiet">
                      ({e.count}x)
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums text-rose-700">
                    {formatRupiah(e.totalAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

async function SalesProfitSection({
  ctx,
  from,
  to,
}: {
  ctx: Awaited<ReturnType<typeof getApotekContext>>;
  from: string;
  to: string;
}) {
  const report = await getSalesProfitReport(ctx, from, to);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            Daftar transaksi penjualan selesai (non-void) beserta HPP aktual FEFO dan margin laba kotor per struk.
          </span>
          <Link
            href="/penjualan"
            className="font-semibold text-primary hover:underline"
          >
            Kelola Transaksi &rarr;
          </Link>
        </div>
        <ExportButtons type="penjualan" from={from} to={to} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-slab p-4 text-slab-ink shadow-[0_8px_24px_-12px_rgba(24,25,29,0.35)]">
          <p className="text-[11px] font-medium text-slab-muted">
            Omzet Penjualan ({report.transactionCount} trx)
          </p>
          <p className="mt-1 text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
            {formatRupiah(report.grossRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total HPP Aktual (FEFO)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
            {formatRupiah(report.totalCogs)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Laba Kotor (Margin {report.marginPercent}%)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-status-success">
            {formatRupiah(report.grossProfit)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total Pembelian Periode
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
            {formatRupiah(report.totalPurchasing)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5">No. Struk</th>
              <th className="px-3 py-2.5">Waktu</th>
              <th className="px-3 py-2.5">Pasien</th>
              <th className="px-3 py-2.5 text-right">Omzet</th>
              <th className="px-3 py-2.5 text-right">HPP</th>
              <th className="px-3.5 py-2.5 text-right">Laba Kotor &amp; Margin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {report.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-quiet"
                >
                  Belum ada transaksi penjualan pada rentang tanggal ini.
                </td>
              </tr>
            ) : (
              report.rows.map((r) => {
                const marginPct = D(r.grandTotal).gt(0)
                  ? D(r.grossProfit).div(D(r.grandTotal)).mul(100).toFixed(1)
                  : "0.0";
                return (
                  <tr key={r.id} className="hover:bg-surface-subtle">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-foreground">
                      <Link
                        href={`/penjualan/${r.id}`}
                        className="hover:text-primary"
                      >
                        {r.sysInvoiceCode}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      }).format(new Date(r.userCreatedAt))}
                    </td>
                    <td className="px-3 py-2.5 text-foreground-secondary">
                      {r.customerName ?? "Umum"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-foreground">
                      {formatRupiah(r.grandTotal)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                      {formatRupiah(r.cogsTotal)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-status-success">
                      {formatRupiah(r.grossProfit)}{" "}
                      <span className="text-[11px] font-normal text-muted-foreground">
                        ({marginPct}%)
                      </span>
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

async function PurchaseSection({
  ctx,
  from,
  to,
}: {
  ctx: Awaited<ReturnType<typeof getApotekContext>>;
  from: string;
  to: string;
}) {
  const report = await getPurchaseReport(ctx, from, to);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            Rekap faktur pembelian PBF berstatus POSTED (non-void) pada periode terpilih.
          </span>
          <Link
            href="/pembelian/baru"
            className="font-semibold text-primary hover:underline"
          >
            + Terima Faktur PBF
          </Link>
          <Link
            href="/keuangan/utang"
            className="font-semibold text-foreground-secondary hover:underline"
          >
            Buku Utang PBF &rarr;
          </Link>
        </div>
        <ExportButtons type="pembelian" from={from} to={to} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-slab p-4 text-slab-ink shadow-[0_8px_24px_-12px_rgba(24,25,29,0.35)]">
          <p className="text-[11px] font-medium text-slab-muted">
            Total Pembelian ({report.invoiceCount} faktur)
          </p>
          <p className="mt-1 text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
            {formatRupiah(report.totalPurchasing)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Pembelian Tunai
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-status-success">
            {formatRupiah(report.cashPurchasing)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Pembelian Kredit (Tempo)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-800">
            {formatRupiah(report.creditPurchasing)}
          </p>
        </div>
        <div className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total PPN / Pajak Masukan
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
            {formatRupiah(report.totalTax)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5">No. Faktur</th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Supplier / PBF</th>
              <th className="px-3 py-2.5">Gudang</th>
              <th className="px-3 py-2.5">Bayar</th>
              <th className="px-3 py-2.5 text-right">Pajak</th>
              <th className="px-3.5 py-2.5 text-right">Grand Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {report.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-quiet"
                >
                  Belum ada faktur pembelian pada periode ini.
                </td>
              </tr>
            ) : (
              report.rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-subtle">
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-foreground">
                    <Link
                      href={`/pembelian/${r.id}`}
                      className="hover:text-primary"
                    >
                      {r.invoiceCode}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                    {r.invoiceDate}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-foreground">
                    {r.supplierName}
                  </td>
                  <td className="px-3 py-2.5 text-foreground-secondary">
                    {r.warehouseName}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge
                      tone={r.paymentMethod === "KREDIT" ? "amber" : "emerald"}
                    >
                      {r.paymentMethod}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {formatRupiah(r.taxAmount)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-foreground">
                    {formatRupiah(r.grandTotal)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function StockCardSection({
  ctx,
  from,
  to,
  warehouseId,
  productId,
}: {
  ctx: Awaited<ReturnType<typeof getApotekContext>>;
  from: string;
  to: string;
  warehouseId: string | null;
  productId: string | null;
}) {
  const sc = await getStockCardReport(ctx, { from, to, warehouseId, productId });
  const extraQuery = warehouseId ? `&warehouseId=${warehouseId}` : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-2 text-xs" method="get">
          <input type="hidden" name="tab" value="kartu-stok" />
          <input type="hidden" name="from" value={from} />
          <input type="hidden" name="to" value={to} />
          <select
            name="warehouseId"
            defaultValue={warehouseId ?? ""}
            aria-label="Filter gudang"
            className="h-8 cursor-pointer rounded-lg border border-border-strong bg-surface pl-2.5 pr-8 text-xs text-foreground"
          >
            <option value="">Semua Gudang</option>
            {sc.warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <select
            name="productId"
            defaultValue={productId ?? ""}
            aria-label="Pilih produk untuk detail mutasi"
            className="h-8 max-w-xs cursor-pointer rounded-lg border border-border-strong bg-surface pl-2.5 pr-8 text-xs text-foreground"
          >
            <option value="">Ringkasan Semua Produk</option>
            {sc.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.sku ? ` (${p.sku})` : ""}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-primary px-3 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
          >
            Tampilkan Kartu Stok
          </button>
        </form>

        <ExportButtons
          type="kartu-stok"
          from={from}
          to={to}
          extraQuery={extraQuery}
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5">Produk</th>
              <th className="px-3 py-2.5 text-right">Stok Awal</th>
              <th className="px-3 py-2.5 text-right">Masuk (+)</th>
              <th className="px-3 py-2.5 text-right">Keluar (-)</th>
              <th className="px-3 py-2.5 text-right">Stok Akhir</th>
              <th className="px-3.5 py-2.5 text-right">Rincian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sc.summaryRows.map((r) => (
              <tr
                key={r.productId}
                className={
                  r.productId === productId
                    ? "bg-primary-soft/65"
                    : "hover:bg-surface-subtle"
                }
              >
                <td className="px-3.5 py-2.5">
                  <div className="font-semibold text-foreground">
                    {r.productName}
                  </div>
                  <div className="font-mono text-[11px] text-quiet">
                    {r.sku ?? "-"} · {r.unitLabel}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-foreground-secondary">
                  {formatIndonesianNumber(r.openingQty, 2)}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-status-success">
                  +{formatIndonesianNumber(r.qtyIn, 2)}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-rose-700">
                  -{formatIndonesianNumber(r.qtyOut, 2)}
                </td>
                <td className="px-3 py-2.5 text-right font-bold tabular-nums text-foreground">
                  {formatIndonesianNumber(r.closingQty, 2)} {r.unitLabel}
                </td>
                <td className="px-3.5 py-2.5 text-right">
                  <Link
                    href={`/laporan?tab=kartu-stok&from=${from}&to=${to}${
                      warehouseId ? `&warehouseId=${warehouseId}` : ""
                    }&productId=${r.productId}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    Mutasi
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {productId && (
        <section className="overflow-hidden rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
          <div className="flex items-center justify-between border-b border-border bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-foreground">
              Buku Mutasi Kronologis (Kartu Stok Detail)
            </h2>
            <Link
              href={`/master/produk/${productId}`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Buka Master Produk &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Waktu</th>
                  <th className="px-3 py-2">Gudang &amp; Batch</th>
                  <th className="px-3 py-2">Mutasi &amp; Dokumen</th>
                  <th className="px-3 py-2 text-right">Awal</th>
                  <th className="px-3 py-2 text-right">Delta</th>
                  <th className="px-3 py-2 text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sc.ledgerRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-8 text-center text-quiet"
                    >
                      Tidak ada mutasi untuk produk terpilih pada rentang tanggal ini.
                    </td>
                  </tr>
                ) : (
                  sc.ledgerRows.map((m) => {
                    const meta = getMutationTypeMeta(m.mutationType);
                    return (
                      <tr key={m.id} className="hover:bg-surface-subtle">
                        <td className="px-3 py-2 tabular-nums text-muted-foreground">
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "short",
                            timeStyle: "short",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(m.createdAt))}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-foreground">
                            {m.warehouseName}
                          </div>
                          <div className="font-mono text-[11px] text-quiet">
                            {m.batchCode} · ED {m.expireDate}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {m.documentCode}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                          {formatIndonesianNumber(m.balanceBefore, 2)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-semibold tabular-nums ${
                            D(m.qtyDelta).gte(0)
                              ? "text-status-success"
                              : "text-rose-700"
                          }`}
                        >
                          {D(m.qtyDelta).gt(0) ? "+" : ""}
                          {formatIndonesianNumber(m.qtyDelta, 2)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums text-foreground">
                          {formatIndonesianNumber(m.balanceAfter, 2)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

async function StockEdSection({
  ctx,
  from,
  to,
}: {
  ctx: Awaited<ReturnType<typeof getApotekContext>>;
  from: string;
  to: string;
}) {
  const report = await getStockAndEdReport(ctx, 90);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Pemantauan produk defecta di bawah stok minimum dan batch FEFO mendekati/melewati kedaluwarsa (&le; 90 hari) beserta aksi tindak lanjut.
        </p>
        <ExportButtons type="stok-ed" from={from} to={to} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-3">
            <h2 className="text-sm font-bold text-foreground">
              Obat Defecta / Stok Minimum ({report.lowStockProducts.length})
            </h2>
            <div className="flex items-center gap-1.5">
              <Link
                href="/pembelian/baru"
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground hover:bg-muted"
              >
                <PackagePlus className="h-3 w-3 text-primary" aria-hidden="true" />
                Terima Faktur
              </Link>
              <Link
                href="/analisis/defecta"
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-[#fdfcfa] hover:bg-primary-hover"
              >
                <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                Buat Auto-PO
              </Link>
            </div>
          </div>

          {report.lowStockProducts.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-quiet">
              Seluruh produk berada di atas stok minimum.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2 text-right">Status Stok</th>
                  <th className="px-3 py-2 text-right">Min</th>
                  <th className="px-3 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.lowStockProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-subtle">
                    <td className="px-3 py-2">
                      <Link
                        href={`/master/produk/${p.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {p.name}
                      </Link>
                      {p.sku && (
                        <div className="font-mono text-[10px] text-quiet">
                          {p.sku}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <StockStatusBadge
                        stockBase={p.stockTotal}
                        minStock={p.stockMinimum}
                        unitLabel={p.unitLabel}
                      />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                      {p.stockMinimum} {p.unitLabel}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        href="/analisis/defecta"
                        className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-primary hover:underline"
                      >
                        Order PO
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-3">
            <h2 className="text-sm font-bold text-foreground">
              Batch Mendekati / Lewat ED (&le; 90h) ({report.expiringLots.length})
            </h2>
            <Link
              href="/persediaan/kadaluarsa"
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-[#fdfcfa] hover:bg-primary-hover"
            >
              <Flame className="h-3 w-3" aria-hidden="true" />
              Kelola &amp; Musnahkan ED
            </Link>
          </div>

          {report.expiringLots.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-quiet">
              Tidak ada batch aktif yang mendekati kedaluwarsa dalam 90 hari.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Produk &amp; Batch</th>
                  <th className="px-3 py-2">ED</th>
                  <th className="px-3 py-2 text-right">Sisa</th>
                  <th className="px-3 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.expiringLots.map((lot) => (
                  <tr key={lot.id} className="hover:bg-surface-subtle">
                    <td className="px-3 py-2">
                      <Link
                        href={`/master/produk/${lot.productId}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {lot.productName}
                      </Link>
                      <div className="font-mono text-[11px] text-quiet">
                        {lot.batchCode} · {lot.warehouseName}
                      </div>
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      <ExpiryBadge expireDate={lot.expireDate} />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                      {formatIndonesianNumber(lot.qtyRemaining, 2)}{" "}
                      {lot.unitLabel}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        href="/persediaan/kadaluarsa"
                        className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-rose-700 hover:underline"
                      >
                        Tindak Lanjut
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

async function SipnapSection({
  ctx,
  from,
  to,
}: {
  ctx: Awaited<ReturnType<typeof getApotekContext>>;
  from: string;
  to: string;
}) {
  const rows = await getSipnapReport(ctx, from, to);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Catatan mutasi masuk &amp; keluar produk golongan{" "}
          <span className="font-semibold text-foreground">NARKOTIKA</span> dan{" "}
          <span className="font-semibold text-foreground">PSIKOTROPIKA</span> beserta identitas pasien &amp; dokter (SIP).
        </p>
        <a
          href={`/api/reports/sipnap?from=${from}&to=${to}&format=csv`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV SIPNAP
        </a>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Produk &amp; Golongan</th>
              <th className="px-3 py-2.5">Mutasi &amp; Dokumen</th>
              <th className="px-3 py-2.5 text-right">Qty</th>
              <th className="px-3 py-2.5">Batch / ED</th>
              <th className="px-3 py-2.5">Pasien</th>
              <th className="px-3.5 py-2.5">Dokter &amp; SIP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-quiet"
                >
                  Belum ada mutasi Narkotika atau Psikotropika pada periode ini.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const meta = getMutationTypeMeta(r.mutationType);
                return (
                  <tr key={r.id} className="hover:bg-surface-subtle">
                    <td className="px-3.5 py-2.5 tabular-nums text-muted-foreground">
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "short",
                        timeZone: "Asia/Jakarta",
                      }).format(new Date(r.date))}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-foreground">
                        {r.productName}
                      </div>
                      <div className="mt-0.5">
                        <DrugClassBadge classification={r.drugClassification} />
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {r.documentCode}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-foreground">
                      {formatIndonesianNumber(r.qtyDelta, 2)} {r.unitLabel}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {r.batchCode} · {r.expireDate}
                    </td>
                    <td className="px-3 py-2.5 text-foreground-secondary">
                      <div>{r.customerName ?? "-"}</div>
                      {r.customerAddress && (
                        <div className="text-[11px] text-quiet">
                          {r.customerAddress}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-foreground-secondary">
                      <div>{r.physicianName ?? "-"}</div>
                      {r.physicianSip && (
                        <div className="font-mono text-[11px] text-quiet">
                          SIP: {r.physicianSip}
                        </div>
                      )}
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

export default function LaporanPage(props: PageProps<"/laporan">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            Laporan Keuangan, Stok &amp; SIPNAP
          </h1>
          <p className="text-xs text-muted-foreground">
            Laba-rugi bersih, rincian penjualan &amp; pembelian, kartu stok periodik, peringatan defecta &amp; ED, serta SIPNAP.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          Dashboard Operasional
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ReportContentLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
