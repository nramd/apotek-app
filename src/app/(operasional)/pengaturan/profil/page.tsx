import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ApotekProfileForm } from "@/components/settings/apotek-profile-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getApotekSettings } from "@/server/settings/queries";

async function ProfileLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "SETTINGS_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="SETTINGS_MANAGE" />;
  }
  const initial = await getApotekSettings(ctx);
  return <ApotekProfileForm initial={initial} />;
}

export default function PengaturanProfilPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Profil &amp; Legalitas Apotek
          </h1>
          <p className="text-xs text-muted-foreground">
            Data identitas outlet, SIA, NPWP, APJ (STRA/SIPA), APING, serta rekening bank untuk header cetak dokumen.
          </p>
        </div>

        <Link
          href="/pengaturan/konfigurasi"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3.5 text-xs font-semibold text-foreground-secondary shadow-2xs transition-colors hover:bg-surface-subtle"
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
