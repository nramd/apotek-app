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
import { formatRupiah } from "@/lib/currency";
import { getReceivableTtpDetail } from "@/server/finance/receivables";
import { getApotekSettings } from "@/server/settings/queries";

async function TtpLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "FINANCE_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="FINANCE_MANAGE" />;
  }

  let ttp;
  try {
    ttp = await getReceivableTtpDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }

  const settings = await getApotekSettings(ctx);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/keuangan/piutang"
          className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Piutang Usaha
        </Link>
        <PrintButton label="Cetak Tanda Terima Penagihan (TTP)" />
      </div>

      <article className="mx-auto max-w-2xl rounded-xl border border-slate-300 bg-white p-7 text-xs text-slate-900 shadow-xs print:border-0 print:p-0 print:shadow-none">
        <header className="border-b-2 border-slate-900 pb-3 text-center">
          <h2 className="text-base font-bold uppercase tracking-wide">
            {settings.apotekName}
          </h2>
          <p className="text-[11px] text-slate-700">
            {settings.address ?? "-"}
            {settings.phone ? ` · Telp: ${settings.phone}` : ""}
          </p>
          <p className="text-[11px] text-slate-700">
            SIA: {settings.siaNumber ?? "-"} · NPWP: {settings.npwp ?? "-"}
          </p>
        </header>

        <div className="mt-4 text-center">
          <h3 className="text-sm font-bold uppercase underline">
            TANDA TERIMA PENAGIHAN (TTP)
          </h3>
          <p className="mt-0.5 font-mono text-xs font-semibold">
            Ref. Faktur: {ttp.sysInvoiceCode}
            {ttp.extInvoiceCode ? ` (PO: ${ttp.extInvoiceCode})` : ""}
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-0.5">
            <p className="font-semibold">Ditagihkan kepada:</p>
            <p className="font-bold">{ttp.customerName}</p>
            <p>{ttp.customerAddress ?? "-"}</p>
            {ttp.customerPhone && <p>Telp: {ttp.customerPhone}</p>}
          </div>
          <div className="space-y-0.5">
            <p>Tanggal Faktur: {ttp.saleDate}</p>
            <p>Jatuh Tempo: {ttp.dueDate}</p>
            <p>
              Status: <b className="uppercase">{ttp.status}</b>
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded border border-slate-300">
          <table className="min-w-full divide-y divide-slate-300 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase">
              <tr>
                <th className="px-3 py-2">Keterangan Tagihan</th>
                <th className="px-3 py-2 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="px-3 py-2">Total Nilai Faktur Penjualan</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatRupiah(ttp.grandTotal)}
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2">Nilai Piutang Awal (Kredit)</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatRupiah(ttp.creditOriginal)}
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2">Potongan Retur Kredit</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  - {formatRupiah(ttp.creditReturnAmount)}
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2">Total Sudah Dibayar</td>
                <td className="px-3 py-2 text-right tabular-nums text-emerald-700">
                  - {formatRupiah(ttp.paidAmount)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="px-3 py-2">SISA TAGIHAN HARUS DIBAYAR</td>
                <td className="px-3 py-2 text-right tabular-nums text-primary">
                  {formatRupiah(ttp.remainingAmount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {ttp.payments.length > 0 && (
          <div className="mt-4">
            <p className="mb-1 font-semibold">Riwayat Cicilan / Pembayaran:</p>
            <ul className="space-y-1 text-[11px] text-slate-700">
              {ttp.payments.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <span>
                    {p.paymentDate} · {p.code} ({p.cashAccountName})
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatRupiah(p.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(settings.bankName || settings.bankAccountNumber) && (
          <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-2.5 text-[11px]">
            <p className="font-semibold">Informasi Rekening Pembayaran:</p>
            <p>
              {settings.bankName ?? "-"} {settings.bankBranch ? `(${settings.bankBranch})` : ""} · No. Rek:{" "}
              <span className="font-mono font-bold">
                {settings.bankAccountNumber ?? "-"}
              </span>{" "}
              · a.n. {settings.bankAccountName ?? settings.apotekName}
            </p>
          </div>
        )}

        <footer className="mt-8 grid grid-cols-2 gap-6 text-center">
          <div className="space-y-12">
            <p>Penerima / Pelanggan,</p>
            <p className="font-semibold underline">{ttp.customerName}</p>
          </div>
          <div className="space-y-12">
            <p>Penagih / Bagian Keuangan,</p>
            <p className="font-semibold underline">{settings.apotekName}</p>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function CetakTtpPage(
  props: PageProps<"/keuangan/piutang/[id]/ttp">,
) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <TtpLoader paramsPromise={props.params} />
    </Suspense>
  );
}
