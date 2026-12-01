import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApotekProfileForm } from "@/components/settings/apotek-profile-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { getApotekSettings } from "@/server/settings/queries";

async function ProfileLoader() {
  await connection();
  const ctx = await getApotekContext();
  const initial = await getApotekSettings(ctx);
  return <ApotekProfileForm initial={initial} />;
}

export default function PengaturanProfilPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Profil &amp; Legalitas Apotek
          </h1>
          <p className="text-xs text-slate-500">
            Data identitas outlet, SIA, NPWP, APJ (STRA/SIPA), APING, serta rekening bank untuk header cetak dokumen.
          </p>
        </div>

        <Link
          href="/pengaturan/konfigurasi"
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
        >
          Konfigurasi Sistem →
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ProfileLoader />
      </Suspense>
    </div>
  );
}
