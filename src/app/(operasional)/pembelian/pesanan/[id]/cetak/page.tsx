import { PurchaseOrderType } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PrintButton } from "@/components/ui/print-button";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { AppError } from "@/lib/api/errors";
import { formatIndonesianNumber } from "@/lib/currency";
import { getPurchaseOrderDetail } from "@/server/purchasing/orders";
import { getApotekSettings } from "@/server/settings/queries";

const SP_TITLES: Record<PurchaseOrderType, string> = {
  REGULER: "SURAT PESANAN OBAT / ALKES REGULER",
  PREKURSOR: "SURAT PESANAN OBAT MENGANDUNG PREKURSOR FARMASI",
  OOT: "SURAT PESANAN OBAT-OBAT TERTENTU (OOT)",
  PSIKOTROPIKA: "SURAT PESANAN PSIKOTROPIKA",
  NARKOTIKA: "SURAT PESANAN NARKOTIKA",
};

async function PrintPoLoader({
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

  let po;
  try {
    po = await getPurchaseOrderDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }

  const settings = await getApotekSettings(ctx);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/pembelian/pesanan"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Daftar PO/SP
        </Link>
        <PrintButton label="Cetak Surat Pesanan (PDF/Print)" />
      </div>

      <article className="mx-auto max-w-3xl rounded-xl border border-slate-300 bg-white p-8 text-xs text-slate-900 shadow-xs print:border-0 print:p-0 print:shadow-none">
        {/* Kop Apotek */}
        <header className="border-b-2 border-slate-900 pb-3 text-center">
          <h2 className="text-lg font-bold uppercase tracking-wide">
            {settings.apotekName}
          </h2>
          <p className="text-[11px] text-slate-700">
            {settings.address ?? "Alamat apotek belum dilengkapi"}
            {settings.phone ? ` · Telp: ${settings.phone}` : ""}
          </p>
          <p className="text-[11px] font-medium text-slate-700">
            SIA: {settings.siaNumber ?? "-"} · APJ: {settings.apjName ?? "-"} ·
            SIPA: {settings.apjSipaNumber ?? "-"}
          </p>
        </header>

        <div className="mt-4 text-center">
          <h3 className="text-sm font-bold uppercase underline">
            {SP_TITLES[po.poType]}
          </h3>
          <p className="mt-0.5 font-mono text-xs font-semibold">
            Nomor: {po.poCode}
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="font-semibold">Yang bertanda tangan di bawah ini:</p>
            <p>Nama APJ: {settings.apjName ?? "-"}</p>
            <p>Jabatan: Apoteker Penanggung Jawab</p>
            <p>No. SIPA: {settings.apjSipaNumber ?? "-"}</p>
            <p>No. STRA: {settings.apjStraNumber ?? "-"}</p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold">Mengajukan pesanan kepada:</p>
            <p className="font-bold">{po.supplierName}</p>
            <p>{po.supplierAddress ?? "-"}</p>
            {po.supplierPhone && <p>Telp: {po.supplierPhone}</p>}
            <p>Tanggal SP: {po.orderDate}</p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded border border-slate-300">
          <table className="min-w-full divide-y divide-slate-300 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase">
              <tr>
                <th className="px-2.5 py-2 w-10">No</th>
                <th className="px-2.5 py-2">Nama Obat / Alkes</th>
                <th className="px-2.5 py-2">Zat Aktif &amp; Sediaan</th>
                <th className="px-2.5 py-2 text-right">Jumlah</th>
                <th className="px-2.5 py-2">Satuan</th>
                <th className="px-2.5 py-2">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {po.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="px-2.5 py-2 tabular-nums">{idx + 1}</td>
                  <td className="px-2.5 py-2 font-semibold">
                    {item.productName}
                  </td>
                  <td className="px-2.5 py-2 text-slate-600">
                    {[item.zatAktif, item.sediaan].filter(Boolean).join(" / ") ||
                      "-"}
                  </td>
                  <td className="px-2.5 py-2 text-right font-semibold tabular-nums">
                    {formatIndonesianNumber(item.qtyOrdered, 2)}
                  </td>
                  <td className="px-2.5 py-2">{item.packagingUnitLabel}</td>
                  <td className="px-2.5 py-2 text-slate-600">
                    {item.notes ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {po.notes && (
          <p className="mt-3 text-[11px] text-slate-700">
            Catatan: {po.notes}
          </p>
        )}

        <footer className="mt-8 flex justify-end">
          <div className="w-64 text-center space-y-12">
            <div>
              <p>
                {settings.regency ?? "Apotek"}, {po.orderDate}
              </p>
              <p className="font-semibold">Apoteker Penanggung Jawab,</p>
            </div>
            <div>
              <p className="font-bold underline">
                {settings.apjName ?? "( .............................. )"}
              </p>
              <p className="text-[11px]">
                SIPA: {settings.apjSipaNumber ?? "-"}
              </p>
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function CetakSuratPesananPage(
  props: PageProps<"/pembelian/pesanan/[id]/cetak">,
) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <PrintPoLoader paramsPromise={props.params} />
    </Suspense>
  );
}
