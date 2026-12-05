import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SystemConfigForm } from "@/components/settings/system-config-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getApotekSettings } from "@/server/settings/queries";

async function ConfigLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "SETTINGS_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="SETTINGS_MANAGE" />;
  }
  const initial = await getApotekSettings(ctx);
  return <SystemConfigForm initial={initial} />;
}

export default function PengaturanKonfigurasiPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Konfigurasi Sistem &amp; Struk
          </h1>
          <p className="text-xs text-muted-foreground">
            Atur status PKP, tanggal tutup buku, prefiks penomoran dokumen, serta format header/footer struk &amp; etiket.
          </p>
        </div>

        <Link
          href="/pengaturan/profil"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3.5 text-xs font-semibold text-foreground-secondary shadow-2xs transition-colors hover:bg-surface-subtle"
        >
          ← Profil &amp; Legalitas
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ConfigLoader />
      </Suspense>
    </div>
  );
}
