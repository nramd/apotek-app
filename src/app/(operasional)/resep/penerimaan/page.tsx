import { connection } from "next/server";
import { Suspense } from "react";
import { PrescriptionFileManager } from "@/components/prescriptions/prescription-file-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { listPrescriptionFiles } from "@/server/prescriptions/files";
import { getPrescriptionFormLookups } from "@/server/prescriptions/queries";

async function PrescriptionFilesLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const [files, lookups] = await Promise.all([
    listPrescriptionFiles(ctx),
    getPrescriptionFormLookups(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <PrescriptionFileManager
      initialFiles={files}
      lookups={lookups}
      todayStr={todayStr}
    />
  );
}

export default function PenerimaanResepPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Penerimaan Berkas Resep &amp; Kontrol Iter
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Catat berkas resep asli dengan batas pengulangan (Iter), pantau kuota penebusan bertahap, dan cetak Copy Resep.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PrescriptionFilesLoader />
      </Suspense>
    </div>
  );
}
