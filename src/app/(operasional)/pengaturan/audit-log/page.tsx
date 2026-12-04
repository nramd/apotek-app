import { AuditAction } from "@prisma/client";
import { Download } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import {
  AUDIT_ACTION_META,
  getAuditActionMeta,
} from "@/lib/audit-labels";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listAuditLogs } from "@/server/audit/log";

async function AuditLogLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "USERS_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="USERS_MANAGE"
      />
    );
  }

  const sp = await searchParamsPromise;
  const rawAction = typeof sp.action === "string" ? sp.action : "";
  const action =
    rawAction && rawAction in AuditAction
      ? (rawAction as AuditAction)
      : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const data = await listAuditLogs(ctx, {
    action,
    q: q || undefined,
    limit: 150,
  });

  const exportParams = new URLSearchParams({ type: "audit-log" });
  if (action) exportParams.set("action", action);
  if (q) exportParams.set("q", q);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Log Ditampilkan
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {data.summary.totalLogs} entri
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Aksi Sensitif / Kritikal
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {data.summary.criticalCount} entri
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Aktivitas Login
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-sky-700">
            {data.summary.loginCount} kali
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-2 text-xs" method="get">
          <select
            name="action"
            aria-label="Filter jenis aktivitas audit"
            defaultValue={action ?? ""}
            className="h-8 cursor-pointer rounded-lg border border-border-strong bg-surface pl-2.5 pr-8 text-xs text-foreground"
          >
            <option value="">Semua Jenis Aktivitas</option>
            {Object.entries(AUDIT_ACTION_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Cari email, kode dokumen, atau deskripsi..."
            className="h-8 w-64 rounded-lg border border-border bg-surface px-2.5 text-xs"
          />
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Filter Log
          </button>
        </form>

        <div className="flex items-center gap-2">
          <a
            href={`/api/reports/export?${exportParams.toString()}&format=csv`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground-secondary hover:bg-surface-subtle"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </a>
          <a
            href={`/api/reports/export?${exportParams.toString()}&format=xls`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary-border bg-primary-soft px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-[#fdfcfa]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Excel (.xls)
          </a>
        </div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5">Waktu (WIB)</th>
                <th className="px-3.5 py-2.5">Pengguna &amp; Role</th>
                <th className="px-3.5 py-2.5">Aktivitas</th>
                <th className="px-3.5 py-2.5">Ringkasan Perubahan</th>
                <th className="px-3.5 py-2.5">IP / Entitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3.5 py-8 text-center text-quiet">
                    Belum ada catatan audit log sesuai filter.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => {
                  const meta = getAuditActionMeta(item.action);
                  return (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-muted-foreground">
                        {new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "short",
                          timeStyle: "medium",
                          timeZone: "Asia/Jakarta",
                        }).format(new Date(item.createdAt))}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-foreground">
                          {item.userEmail}
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {item.userRole}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-foreground-secondary">
                        {item.summary}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground">
                        <div>{item.entityType}</div>
                        <div className="text-[10px] text-quiet">
                          {item.ipAddress ?? "-"}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AuditLogPage(
  props: PageProps<"/pengaturan/audit-log">,
) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Audit Log Aktivitas Sensitif
        </h1>
        <p className="text-xs text-muted-foreground">
          Catatan imutabel aktivitas login, pembatalan faktur (void), penyesuaian/pemusnahan stok, update harga, serta manajemen staf &amp; tenant.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <AuditLogLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
