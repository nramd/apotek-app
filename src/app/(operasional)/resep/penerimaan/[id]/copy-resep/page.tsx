import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PrintButton } from "@/components/ui/print-button";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { formatIndonesianNumber } from "@/lib/currency";
import { getPrescriptionFileDetail } from "@/server/prescriptions/files";
import { getApotekSettings } from "@/server/settings/queries";

async function CopyResepLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();

  let file;
  try {
    file = await getPrescriptionFileDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }

  const settings = await getApotekSettings(ctx);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/resep/penerimaan/${file.id}`}
          className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Detail Berkas Resep
        </Link>
        <PrintButton label="Cetak Copy Resep (Apograph)" />
      </div>

      <article className="mx-auto max-w-xl rounded-xl border border-slate-300 bg-white p-7 text-xs text-slate-900 shadow-xs print:border-0 print:p-0 print:shadow-none">
        <header className="border-b-2 border-slate-900 pb-3 text-center">
          <h2 className="text-base font-bold uppercase tracking-wide">
            {settings.apotekName}
          </h2>
          <p className="text-[11px] text-slate-700">
            {settings.address ?? "Alamat apotek belum dilengkapi"}
            {settings.phone ? ` · Telp: ${settings.phone}` : ""}
          </p>
          <p className="text-[11px] font-medium text-slate-700">
            SIA: {settings.siaNumber ?? "-"} · APA:{" "}
            {file.pharmacistName ?? settings.apjName ?? "-"} · SIPA:{" "}
            {file.pharmacistSipa ?? settings.apjSipaNumber ?? "-"}
          </p>
        </header>

        <div className="mt-4 text-center">
          <h3 className="text-sm font-bold uppercase underline">
            SALINAN RESEP (APOGRAPH)
          </h3>
          <p className="mt-0.5 font-mono text-[11px]">
            No. Berkas: {file.prescriptionCode}
            {file.iterRx > 1 ? ` · ITER ${file.iterRx}x` : ""}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 border-b border-slate-200 pb-3 text-[11px]">
          <div>
            <p>
              Dari Dokter: <b>{file.physicianName}</b>
            </p>
            <p>SIP: {file.physicianSip}</p>
          </div>
          <div>
            <p>
              Untuk Pasien: <b>{file.customerName}</b>
            </p>
            <p>Tanggal Resep: {file.prescriptionDate}</p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {file.items.map((it) => (
            <div
              key={it.id}
              className="border-b border-dashed border-slate-200 pb-2"
            >
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">
                  R/ {it.productName} No.{" "}
                  {formatIndonesianNumber(it.qty, 2)} {it.packagingUnitLabel}
                </span>
                <span className="font-mono text-[11px] font-bold uppercase text-primary">
                  {it.copyStatusLabel}
                </span>
              </div>
              {it.text && (
                <p className="pl-5 text-[11px] italic text-slate-700">
                  S {it.text}
                </p>
              )}
            </div>
          ))}
        </div>

        <footer className="mt-8 flex items-end justify-between text-[11px]">
          <div className="font-bold uppercase tracking-wider">p.c.c.</div>
          <div className="w-56 text-center space-y-12">
            <div>
              <p>Cap Apotek &amp; Paraf Apoteker,</p>
            </div>
            <div>
              <p className="font-bold underline">
                {file.pharmacistName ?? settings.apjName ?? "Apoteker"}
              </p>
              <p className="text-[10px]">
                SIPA: {file.pharmacistSipa ?? settings.apjSipaNumber ?? "-"}
              </p>
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function CopyResepPage(
  props: PageProps<"/resep/penerimaan/[id]/copy-resep">,
) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <CopyResepLoader paramsPromise={props.params} />
    </Suspense>
  );
}
