import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { getSipnapReport } from "@/server/reports/queries";

function csvCell(value: string | null | undefined): string {
  const safe = (value ?? "").replace(/"/g, '""');
  return `"${safe}"`;
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "REPORTS_FINANCIAL");
    const sp = req.nextUrl.searchParams;
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    const monthStart = `${todayStr.slice(0, 7)}-01`;

    const from = sp.get("from") || monthStart;
    const to = sp.get("to") || todayStr;
    const cls = sp.get("classification");
    const classification =
      cls === "NARKOTIKA" || cls === "PSIKOTROPIKA" ? cls : undefined;
    const format = sp.get("format");

    const rows = await getSipnapReport(ctx, from, to, classification);

    if (format === "csv") {
      const header = [
        "Tanggal",
        "Produk",
        "Golongan",
        "Mutasi",
        "Qty",
        "Satuan",
        "Batch",
        "ED",
        "Dokumen",
        "Pasien",
        "Alamat Pasien",
        "Dokter",
        "Alamat Dokter",
        "SIP Dokter",
      ].join(",");

      const lines = rows.map((r) =>
        [
          csvCell(r.date),
          csvCell(r.productName),
          csvCell(r.drugClassification),
          csvCell(r.mutationType),
          csvCell(r.qtyDelta),
          csvCell(r.unitLabel),
          csvCell(r.batchCode),
          csvCell(r.expireDate),
          csvCell(r.documentCode),
          csvCell(r.customerName),
          csvCell(r.customerAddress),
          csvCell(r.physicianName),
          csvCell(r.physicianAddress),
          csvCell(r.physicianSip),
        ].join(","),
      );

      return new Response([header, ...lines].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="laporan-sipnap-${from}_${to}.csv"`,
        },
      });
    }

    return ok(rows);
  } catch (error) {
    return handleRouteError(error);
  }
}
