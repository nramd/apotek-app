import { PrescriptionHandlingStatus } from "@prisma/client";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CancelPrescriptionAction } from "@/components/prescriptions/cancel-prescription-action";
import { Badge, DrugClassBadge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { getPrescriptionDetail } from "@/server/prescriptions/queries";

async function PrescriptionDetailLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();

  let rx;
  try {
    rx = await getPrescriptionDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 erp-card p-4">
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-foreground">
              {rx.prescriptionCode}
            </span>
            <Badge
              tone={
                rx.handlingStatus === PrescriptionHandlingStatus.OPEN
                  ? "amber"
                  : rx.handlingStatus === PrescriptionHandlingStatus.CLOSED
                    ? "emerald"
                    : "rose"
              }
            >
              {rx.handlingStatus}
            </Badge>
            {rx.hasSipnap && <Badge tone="purple">SIPNAP</Badge>}
          </div>
          <p className="text-foreground-secondary">
            Pasien: <span className="font-semibold">{rx.customerName}</span>{" "}
            {rx.customerAddress ? `(${rx.customerAddress})` : ""}
          </p>
          <p className="text-foreground-secondary">
            Dokter: <span className="font-semibold">{rx.physicianName}</span> ·
            SIP: <span className="font-mono">{rx.physicianSip}</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Total Resep</p>
            <p className="text-xl font-bold tabular-nums text-primary">
              {formatRupiah(rx.grandTotal)}
            </p>
          </div>
          {rx.handlingStatus === PrescriptionHandlingStatus.OPEN && (
            <div className="flex items-center gap-2">
              <Link
                href="/kasir"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                Tebus di Kasir POS
              </Link>
              <CancelPrescriptionAction id={rx.id} />
            </div>
          )}
        </div>
      </div>

      {rx.items.length > 0 && (
        <section className="erp-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Obat Non-Racikan
          </h2>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2">Golongan</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2">Signa / Catatan</th>
                  <th className="px-3 py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rx.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 font-semibold text-foreground">
                      {item.productName}
                    </td>
                    <td className="px-3 py-2">
                      <DrugClassBadge classification={item.drugClassification} />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatIndonesianNumber(item.qty, 2)}{" "}
                      {item.packagingUnitLabel}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {item.notes ?? "-"}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {rx.concoctions.length > 0 && (
        <section className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Obat Racikan
          </h2>
          {rx.concoctions.map((conc) => (
            <div
              key={conc.id}
              className="rounded-md border border-border p-3 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-foreground">
                    {conc.name} —{" "}
                    {formatIndonesianNumber(conc.qty, 2)}{" "}
                    {conc.packagingUnitLabel}
                  </span>
                  {conc.notes && (
                    <p className="text-[11px] text-muted-foreground">
                      Signa: {conc.notes}
                    </p>
                  )}
                </div>
                <span className="font-bold tabular-nums text-foreground">
                  {formatRupiah(conc.grandTotal)}
                </span>
              </div>
              <ul className="space-y-1 border-t border-border pt-2 text-[11px] text-foreground-secondary">
                {conc.components.map((comp) => (
                  <li key={comp.id} className="flex justify-between">
                    <span>
                      • {comp.productName} (
                      {formatIndonesianNumber(comp.qty, 4)}{" "}
                      {comp.packagingUnitLabel})
                    </span>
                    <span className="tabular-nums">
                      {formatRupiah(comp.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export default function DetailResepPage(props: PageProps<"/resep/[id]">) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/resep"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface shadow-2xs transition-colors text-foreground-secondary hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Detail Resep
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Rincian komposisi resep dan status penebusan di Kasir POS.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PrescriptionDetailLoader paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
