import { ApotekRole, AuditAction } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
  requireRole,
} from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError } from "@/lib/api/response";
import { toCsv, toExcelXml } from "@/lib/export-table";
import {
  getDefectaAnalysis,
  getParetoAnalysis,
} from "@/server/analytics/queries";
import { listAuditLogs } from "@/server/audit/log";
import { listCashAccounts } from "@/server/finance/accounts";
import { listCashTransactions } from "@/server/finance/cashbook";
import {
  getFinancialProfitLossReport,
  getPurchaseReport,
  getSalesProfitReport,
  getStockAndEdReport,
  getStockCardReport,
} from "@/server/reports/queries";

type ExportType =
  | "laba-rugi"
  | "penjualan"
  | "pembelian"
  | "kartu-stok"
  | "stok-ed"
  | "pareto"
  | "defecta"
  | "buku-kas"
  | "audit-log";

function respondExport(
  filenameBase: string,
  sheetName: string,
  format: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
) {
  if (format === "xls") {
    const body = toExcelXml(sheetName, headers, rows);
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.ms-excel; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filenameBase}.xls"`,
      },
    });
  }

  const body = toCsv(headers, rows);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const type = (sp.get("type") ?? "laba-rugi") as ExportType;
    const format = sp.get("format") === "xls" ? "xls" : "csv";

    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    const monthStart = `${todayStr.slice(0, 7)}-01`;
    const fromParam = sp.get("from") ?? "";
    const toParam = sp.get("to") ?? "";
    const from = /^\d{4}-\d{2}-\d{2}$/.test(fromParam) ? fromParam : monthStart;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(toParam) ? toParam : todayStr;

    switch (type) {
      case "laba-rugi": {
        requirePermission(ctx, "REPORTS_FINANCIAL");
        const pl = await getFinancialProfitLossReport(ctx, from, to);
        const rows: (string | number)[][] = [
          ["Periode", `${pl.from} s/d ${pl.to}`],
          ["Jumlah Transaksi Penjualan", pl.transactionCount],
          ["Omzet Bruto Penjualan", Number(pl.grossSalesRevenue)],
          ["Total Diskon & Voucher", Number(pl.invoiceAndVoucherDiscount)],
          ["Retur Penjualan", Number(pl.salesReturnTotal)],
          ["Pendapatan Bersih Penjualan", Number(pl.netSalesRevenue)],
          ["HPP Aktual FEFO", Number(pl.totalCogs)],
          ["Pemulihan HPP Retur", Number(pl.returnedCogs)],
          ["HPP Bersih", Number(pl.netCogs)],
          ["Laba Kotor", Number(pl.grossProfit)],
          ["Margin Kotor (%)", Number(pl.grossMarginPercent)],
          ["Pendapatan Lain-Lain (Buku Kas)", Number(pl.otherIncome)],
          ["Beban Operasional (Buku Kas)", Number(pl.operatingExpenses)],
          ["Biaya MDR Kanal Bayar", Number(pl.mdrFees)],
          ["Kerugian Pemusnahan ED", Number(pl.expiredDisposalLoss)],
          ["Laba Bersih", Number(pl.netProfit)],
          ["Margin Bersih (%)", Number(pl.netMarginPercent)],
          ...pl.expenseBreakdown.map((e) => [
            `Beban: ${e.category} (${e.count}x)`,
            Number(e.totalAmount),
          ]),
        ];
        return respondExport(
          `laporan-laba-rugi-${from}_${to}`,
          "Laba Rugi",
          format,
          ["Komponen Keuangan", "Nilai (Rp / %)"],
          rows,
        );
      }
      case "penjualan": {
        requirePermission(ctx, "REPORTS_FINANCIAL");
        const sales = await getSalesProfitReport(ctx, from, to);
        return respondExport(
          `laporan-penjualan-${from}_${to}`,
          "Penjualan",
          format,
          ["No. Struk", "Waktu (ISO)", "Pelanggan", "Grand Total", "HPP FEFO", "Laba Kotor"],
          sales.rows.map((r) => [
            r.sysInvoiceCode,
            r.userCreatedAt,
            r.customerName ?? "Umum",
            Number(r.grandTotal),
            Number(r.cogsTotal),
            Number(r.grossProfit),
          ]),
        );
      }
      case "pembelian": {
        requirePermission(ctx, "REPORTS_FINANCIAL");
        const pur = await getPurchaseReport(ctx, from, to);
        return respondExport(
          `laporan-pembelian-${from}_${to}`,
          "Pembelian",
          format,
          [
            "No. Faktur",
            "Tanggal",
            "Supplier",
            "Gudang",
            "Metode Bayar",
            "Jumlah Item",
            "Pajak",
            "Grand Total",
          ],
          pur.rows.map((r) => [
            r.invoiceCode,
            r.invoiceDate,
            r.supplierName,
            r.warehouseName,
            r.paymentMethod,
            r.itemCount,
            Number(r.taxAmount),
            Number(r.grandTotal),
          ]),
        );
      }
      case "kartu-stok": {
        requirePermission(ctx, "REPORTS_FINANCIAL");
        const warehouseId = sp.get("warehouseId") || null;
        const sc = await getStockCardReport(ctx, { from, to, warehouseId });
        return respondExport(
          `kartu-stok-${from}_${to}`,
          "Kartu Stok",
          format,
          [
            "Kode SKU",
            "Nama Produk",
            "Satuan",
            "Stok Awal",
            "Masuk",
            "Keluar",
            "Stok Akhir",
            "Stok Saat Ini",
          ],
          sc.summaryRows.map((r) => [
            r.sku ?? "-",
            r.productName,
            r.unitLabel,
            Number(r.openingQty),
            Number(r.qtyIn),
            Number(r.qtyOut),
            Number(r.closingQty),
            Number(r.currentStockQty),
          ]),
        );
      }
      case "stok-ed": {
        requirePermission(ctx, "REPORTS_FINANCIAL");
        const stockEd = await getStockAndEdReport(ctx);
        return respondExport(
          `laporan-ed-${todayStr}`,
          "Batch Mendekati ED",
          format,
          ["Produk", "Batch", "Gudang", "Tanggal ED", "Sisa Hari", "Sisa Qty", "Satuan", "HPP/Unit"],
          stockEd.expiringLots.map((l) => [
            l.productName,
            l.batchCode,
            l.warehouseName,
            l.expireDate,
            l.daysLeft,
            Number(l.qtyRemaining),
            l.unitLabel,
            Number(l.unitCost),
          ]),
        );
      }
      case "pareto": {
        requirePermission(ctx, "ANALYTICS_MANAGE");
        const metric = sp.get("metric") === "QTY" ? "QTY" : "REVENUE";
        const pareto = await getParetoAnalysis(ctx, { from, to, metric });
        return respondExport(
          `analisis-pareto-${from}_${to}`,
          "Analisis Pareto",
          format,
          [
            "Kelas",
            "SKU",
            "Produk",
            "Qty Terjual",
            "Satuan",
            "Omzet",
            "Laba Kotor",
            "Kontribusi (%)",
            "Kumulatif (%)",
          ],
          pareto.rows.map((r) => [
            r.paretoClass,
            r.sku ?? "-",
            r.productName,
            Number(r.qtySoldBase),
            r.unitLabel,
            Number(r.revenue),
            Number(r.grossProfit),
            Number(r.sharePercent),
            Number(r.cumulativePercent),
          ]),
        );
      }
      case "defecta": {
        requirePermission(ctx, "ANALYTICS_MANAGE");
        const defecta = await getDefectaAnalysis(ctx);
        return respondExport(
          `analisis-defecta-${todayStr}`,
          "Analisis Defecta",
          format,
          [
            "Status",
            "SKU",
            "Produk",
            "Stok Saat Ini",
            "Stok Min",
            "Rata2 Jual/Hari",
            "Days of Supply",
            "Saran Order",
            "Satuan",
            "Harga Beli Terakhir",
          ],
          defecta.rows.map((r) => [
            r.status,
            r.sku ?? "-",
            r.productName,
            Number(r.currentStockBase),
            r.stockMinimum,
            Number(r.avgDailySales),
            r.daysOfSupply ? Number(r.daysOfSupply) : "N/A",
            Number(r.suggestedOrderQty),
            r.defaultUnitLabel,
            Number(r.lastBuyPrice),
          ]),
        );
      }
      case "buku-kas": {
        requirePermission(ctx, "FINANCE_MANAGE");
        const accountTypeParam = sp.get("accountType");
        const [accounts, cashbook] = await Promise.all([
          listCashAccounts(ctx),
          listCashTransactions(ctx),
        ]);
        const allowedAccIds = accountTypeParam
          ? new Set(
              accounts
                .filter((a) => a.accountType === accountTypeParam)
                .map((a) => a.id),
            )
          : null;
        const rows = allowedAccIds
          ? cashbook.items.filter((it) => allowedAccIds.has(it.cashAccountId))
          : cashbook.items;
        const label = accountTypeParam ? accountTypeParam.toLowerCase() : "semua";

        return respondExport(
          `buku-kas-${label}-${todayStr}`,
          `Buku Kas ${label}`,
          format,
          [
            "Kode",
            "Tanggal",
            "Akun Kas",
            "Tipe",
            "Kategori",
            "Bruto",
            "MDR",
            "Netto",
            "Saldo Akhir",
            "Keterangan",
            "Referensi",
          ],
          rows.map((r) => [
            r.code,
            r.transactionDate,
            r.cashAccountName,
            r.transactionType,
            r.category,
            Number(r.amount),
            Number(r.mdrFee),
            Number(r.netAmount),
            Number(r.balanceAfter),
            r.description,
            r.referenceCode ?? "-",
          ]),
        );
      }
      case "audit-log": {
        requireRole(ctx, [ApotekRole.OWNER]);
        const rawAction = sp.get("action");
        const action =
          rawAction && rawAction in AuditAction
            ? (rawAction as AuditAction)
            : undefined;
        const q = sp.get("q") || undefined;
        const logs = await listAuditLogs(ctx, { action, q, limit: 300 });
        return respondExport(
          `audit-log-${todayStr}`,
          "Audit Log",
          format,
          [
            "Waktu (ISO)",
            "Email",
            "Role",
            "Aksi",
            "Entitas",
            "ID Entitas",
            "Ringkasan",
            "IP",
          ],
          logs.items.map((l) => [
            l.createdAt,
            l.userEmail,
            l.userRole,
            l.action,
            l.entityType,
            l.entityId ?? "-",
            l.summary,
            l.ipAddress ?? "-",
          ]),
        );
      }
      default:
        throw new AppError(400, "INVALID_EXPORT_TYPE", "Tipe export tidak dikenal.");
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
