import { Download } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { Badge, DrugClassBadge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext, getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import {
  getFinancialProfitLossReport,
  getPurchaseReport,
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
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Export CSV
      </a>
      <a
        href={`/api/reports/export?${qs}&format=xls`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 shadow-2xs transition-colors hover:bg-emerald-100"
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <Link
                key={t.key}
                href={`/laporan?tab=${t.key}&from=${from}&to=${to}`}
                className={`-mb-px border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>

        <form className="flex items-center gap-2 pb-2 text-xs" method="get">
          <input type="hidden" name="tab" value={tab} />
          {warehouseId && (
            <input type="hidden" name="warehouseId" value={warehouseId} />
          )}
          {productId && <input type="hidden" name="productId" value={productId} />}
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs shadow-2xs"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs shadow-2xs"
          />
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-chrome px-3 text-xs font-semibold text-white transition-colors hover:bg-chrome-deep"
          >
            Terapkan
          </button>
        </form>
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
        <p className="text-xs text-slate-600">
          Laporan laba-rugi gabungan penjualan bersih, HPP batch FEFO, beban operasional Buku Kas, biaya MDR, serta kerugian pemusnahan ED.
        </p>
        <ExportButtons type="laba-rugi" from={from} to={to} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Pendapatan Bersih ({pl.transactionCount} trx)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(pl.netSalesRevenue)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Laba Kotor (Margin {pl.grossMarginPercent}%)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatRupiah(pl.grossProfit)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Total Beban, MDR &amp; ED
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatRupiah(
              D(pl.operatingExpenses)
                .add(D(pl.mdrFees))
                .add(D(pl.expiredDisposalLoss))
                .toFixed(2),
            )}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Laba Bersih (Margin {pl.netMarginPercent}%)
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              netPositive ? "text-primary" : "text-rose-700"
            }`}
          >
            {formatRupiah(pl.netProfit)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="erp-card p-4 space-y-2 text-xs">
          <h2 className="border-b border-slate-100 pb-2 text-sm font-bold text-heading">
            Ikhtisar Laporan Laba-Rugi ({pl.from} s/d {pl.to})
          </h2>
          <div className="divide-y divide-slate-100">
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Omzet Penjualan Bruto</span>
              <span className="font-semibold tabular-nums">
                {formatRupiah(pl.grossSalesRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(-) Diskon Item, Faktur &amp; Voucher</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.invoiceAndVoucherDiscount)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(-) Retur Penjualan</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.salesReturnTotal)}
              </span>
            </div>
            <div className="flex justify-between py-2 font-bold text-slate-900">
              <span>Pendapatan Penjualan Bersih</span>
              <span className="tabular-nums">{formatRupiah(pl.netSalesRevenue)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(-) HPP Aktual FEFO (Neto Retur)</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.netCogs)}
              </span>
            </div>
            <div className="flex justify-between bg-emerald-50/60 px-2 py-2 font-bold text-emerald-800">
              <span>Laba Kotor ({pl.grossMarginPercent}%)</span>
              <span className="tabular-nums">{formatRupiah(pl.grossProfit)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(+) Pendapatan Lain-Lain (Buku Kas)</span>
              <span className="tabular-nums text-emerald-700">
                +{formatRupiah(pl.otherIncome)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(-) Beban Operasional (Buku Kas)</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.operatingExpenses)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(-) Biaya MDR Kanal Pembayaran</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.mdrFees)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">(-) Kerugian Pemusnahan Barang ED</span>
              <span className="tabular-nums text-rose-700">
                -{formatRupiah(pl.expiredDisposalLoss)}
              </span>
            </div>
            <div className="flex justify-between bg-primary-soft/60 px-2 py-2.5 text-sm font-bold text-heading">
              <span>Laba Bersih ({pl.netMarginPercent}%)</span>
              <span className="tabular-nums">{formatRupiah(pl.netProfit)}</span>
            </div>
          </div>
        </section>

        <section className="erp-card p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-heading">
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
            <p className="py-10 text-center text-xs text-slate-400">
              Belum ada catatan beban operasional pada periode ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {pl.expenseBreakdown.map((e) => (
                <div
                  key={e.category}
                  className="flex items-center justify-between py-2"
                >
                  <span className="text-slate-700">
                    {e.category}{" "}
                    <span className="text-[11px] text-slate-400">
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
        <p className="text-xs text-slate-600">
          Daftar transaksi penjualan selesai (non-void) beserta HPP aktual FEFO dan laba kotor per struk.
        </p>
        <ExportButtons type="penjualan" from={from} to={to} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Omzet Penjualan ({report.transactionCount} trx)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(report.grossRevenue)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Total HPP Aktual (FEFO)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(report.totalCogs)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Laba Kotor (Margin {report.marginPercent}%)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-primary">
            {formatRupiah(report.grossProfit)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Total Pembelian Periode</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(report.totalPurchasing)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">No. Struk</th>
              <th className="px-3 py-2.5">Waktu</th>
              <th className="px-3 py-2.5">Pasien</th>
              <th className="px-3 py-2.5 text-right">Omzet</th>
              <th className="px-3 py-2.5 text-right">HPP</th>
              <th className="px-3 py-2.5 text-right">Laba Kotor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                  Belum ada transaksi penjualan pada rentang tanggal ini.
                </td>
              </tr>
            ) : (
              report.rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                    <Link href={`/penjualan/${r.id}`} className="hover:text-heading">
                      {r.sysInvoiceCode}
                    </Link>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-slate-500">
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "short",
                      timeStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(r.userCreatedAt))}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {r.customerName ?? "Umum"}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {formatRupiah(r.grandTotal)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                    {formatRupiah(r.cogsTotal)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-primary">
                    {formatRupiah(r.grossProfit)}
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
        <p className="text-xs text-slate-600">
          Rekap faktur pembelian PBF yang berstatus POSTED (non-void) pada periode terpilih.
        </p>
        <ExportButtons type="pembelian" from={from} to={to} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Total Pembelian ({report.invoiceCount} faktur)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {formatRupiah(report.totalPurchasing)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Pembelian Tunai</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatRupiah(report.cashPurchasing)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Pembelian Kredit (Tempo)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {formatRupiah(report.creditPurchasing)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Total PPN / Pajak Masukan</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(report.totalTax)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">No. Faktur</th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Supplier / PBF</th>
              <th className="px-3 py-2.5">Gudang</th>
              <th className="px-3 py-2.5">Bayar</th>
              <th className="px-3 py-2.5 text-right">Pajak</th>
              <th className="px-3 py-2.5 text-right">Grand Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                  Belum ada faktur pembelian pada periode ini.
                </td>
              </tr>
            ) : (
              report.rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                    <Link href={`/pembelian/${r.id}`} className="hover:text-primary">
                      {r.invoiceCode}
                    </Link>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-slate-600">
                    {r.invoiceDate}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {r.supplierName}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{r.warehouseName}</td>
                  <td className="px-3 py-2">
                    <Badge tone={r.paymentMethod === "KREDIT" ? "amber" : "emerald"}>
                      {r.paymentMethod}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                    {formatRupiah(r.taxAmount)}
                  </td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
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
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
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
            className="h-8 max-w-xs rounded-lg border border-slate-200 bg-white px-2 text-xs"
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
            className="h-8 cursor-pointer rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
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

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">Produk</th>
              <th className="px-3 py-2.5 text-right">Stok Awal</th>
              <th className="px-3 py-2.5 text-right">Masuk (+)</th>
              <th className="px-3 py-2.5 text-right">Keluar (-)</th>
              <th className="px-3 py-2.5 text-right">Stok Akhir</th>
              <th className="px-3 py-2.5 text-right">Rincian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sc.summaryRows.map((r) => (
              <tr
                key={r.productId}
                className={
                  r.productId === productId ? "bg-primary-soft/40" : undefined
                }
              >
                <td className="px-3 py-2">
                  <div className="font-semibold text-slate-900">{r.productName}</div>
                  <div className="font-mono text-[11px] text-slate-400">
                    {r.sku ?? "-"} · {r.unitLabel}
                  </div>
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                  {formatIndonesianNumber(r.openingQty, 2)}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700">
                  +{formatIndonesianNumber(r.qtyIn, 2)}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-rose-700">
                  -{formatIndonesianNumber(r.qtyOut, 2)}
                </td>
                <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
                  {formatIndonesianNumber(r.closingQty, 2)} {r.unitLabel}
                </td>
                <td className="px-3 py-2 text-right">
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
        <section className="erp-card overflow-hidden">
          <div className="border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Buku Mutasi Kronologis (Kartu Stok Detail)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Waktu</th>
                  <th className="px-3 py-2">Gudang &amp; Batch</th>
                  <th className="px-3 py-2">Mutasi &amp; Dokumen</th>
                  <th className="px-3 py-2 text-right">Awal</th>
                  <th className="px-3 py-2 text-right">Delta</th>
                  <th className="px-3 py-2 text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sc.ledgerRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                      Tidak ada mutasi untuk produk terpilih pada rentang tanggal ini.
                    </td>
                  </tr>
                ) : (
                  sc.ledgerRows.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2 tabular-nums text-slate-500">
                        {new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone: "Asia/Jakarta",
                        }).format(new Date(m.createdAt))}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">
                          {m.warehouseName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {m.batchCode} · ED {m.expireDate}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-mono text-[11px] font-semibold">
                          {m.mutationType}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {m.documentCode}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {formatIndonesianNumber(m.balanceBefore, 2)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold tabular-nums ${
                          D(m.qtyDelta).gte(0)
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {D(m.qtyDelta).gt(0) ? "+" : ""}
                        {formatIndonesianNumber(m.qtyDelta, 2)}
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
                        {formatIndonesianNumber(m.balanceAfter, 2)}
                      </td>
                    </tr>
                  ))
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
        <p className="text-xs text-slate-600">
          Pemantauan produk di bawah stok minimum dan batch yang akan/sudah melewati tanggal kedaluwarsa (&le; 90 hari).
        </p>
        <ExportButtons type="stok-ed" from={from} to={to} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Produk di Bawah / Sama dengan Stok Minimum ({report.lowStockProducts.length})
          </h2>
          {report.lowStockProducts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Seluruh produk berada di atas stok minimum.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-2.5 py-2">Produk</th>
                  <th className="px-2.5 py-2 text-right">Stok</th>
                  <th className="px-2.5 py-2 text-right">Min</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.lowStockProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-2.5 py-2 font-semibold text-slate-900">
                      <Link href={`/master/produk/${p.id}`} className="hover:text-heading">
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums text-rose-700">
                      {formatIndonesianNumber(p.stockTotal, 2)} {p.unitLabel}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums text-slate-600">
                      {p.stockMinimum} {p.unitLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Batch Mendekati / Lewat ED (&le; 90 Hari) ({report.expiringLots.length})
          </h2>
          {report.expiringLots.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Tidak ada batch aktif yang mendekati kedaluwarsa dalam 90 hari.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-2.5 py-2">Produk &amp; Batch</th>
                  <th className="px-2.5 py-2">ED</th>
                  <th className="px-2.5 py-2 text-right">Sisa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.expiringLots.map((lot) => (
                  <tr key={lot.id}>
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-slate-900">{lot.productName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {lot.batchCode} · {lot.warehouseName}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 tabular-nums">
                      <Badge tone={lot.daysLeft <= 0 ? "rose" : "amber"}>
                        {lot.expireDate} ({lot.daysLeft}h)
                      </Badge>
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums">
                      {formatIndonesianNumber(lot.qtyRemaining, 2)} {lot.unitLabel}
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
        <p className="text-xs text-slate-600">
          Catatan mutasi masuk &amp; keluar produk golongan{" "}
          <span className="font-semibold">NARKOTIKA</span> dan{" "}
          <span className="font-semibold">PSIKOTROPIKA</span> beserta identitas pasien &amp; dokter (SIP).
        </p>
        <a
          href={`/api/reports/sipnap?from=${from}&to=${to}&format=csv`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV SIPNAP
        </a>
      </div>

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Produk &amp; Golongan</th>
              <th className="px-3 py-2.5">Mutasi &amp; Dokumen</th>
              <th className="px-3 py-2.5 text-right">Qty</th>
              <th className="px-3 py-2.5">Batch / ED</th>
              <th className="px-3 py-2.5">Pasien</th>
              <th className="px-3 py-2.5">Dokter &amp; SIP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                  Belum ada mutasi Narkotika atau Psikotropika pada periode ini.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 tabular-nums text-slate-500">
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(r.date))}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-slate-900">{r.productName}</div>
                    <DrugClassBadge classification={r.drugClassification} />
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-mono text-[11px] font-semibold text-slate-800">
                      {r.mutationType}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {r.documentCode}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {formatIndonesianNumber(r.qtyDelta, 2)} {r.unitLabel}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                    {r.batchCode} · {r.expireDate}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    <div>{r.customerName ?? "-"}</div>
                    {r.customerAddress && (
                      <div className="text-[11px] text-slate-400">
                        {r.customerAddress}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    <div>{r.physicianName ?? "-"}</div>
                    {r.physicianSip && (
                      <div className="font-mono text-[11px] text-slate-500">
                        SIP: {r.physicianSip}
                      </div>
                    )}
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

export default function LaporanPage(props: PageProps<"/laporan">) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Laporan Keuangan, Stok &amp; SIPNAP
        </h1>
        <p className="text-xs text-slate-500">
          Laba-rugi bersih, rincian penjualan &amp; pembelian, kartu stok periodik, pemantauan ED, pelaporan SIPNAP, serta export CSV/Excel.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ReportContentLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
