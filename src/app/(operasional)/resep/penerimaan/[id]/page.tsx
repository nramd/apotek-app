import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PrescriptionFileDetailView } from "@/components/prescriptions/prescription-file-detail";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { getPrescriptionFileDetail } from "@/server/prescriptions/files";

async function RxFileDetailLoader({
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

  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return <PrescriptionFileDetailView file={file} todayStr={todayStr} />;
}

export default function DetailBerkasResepPage(
  props: PageProps<"/resep/penerimaan/[id]">,
) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/resep/penerimaan"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground-secondary hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Detail Berkas Resep &amp; Penebusan Iter
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Pantau kuota iterasi, buat antrean penebusan bertahap ke kasir, dan cetak Copy Resep.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <RxFileDetailLoader paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
