import { PrescriptionHandlingStatus } from "@prisma/client";
import { Eye, FlaskConical, Plus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import { prescriptionListQuery } from "@/lib/validation/prescription";
import { listPrescriptions } from "@/server/prescriptions/queries";

const STATUS_BADGE: Record<
  PrescriptionHandlingStatus,
  { label: string; tone: "amber" | "emerald" | "rose" }
> = {
  OPEN: { label: "Menunggu Tebus (OPEN)", tone: "amber" },
  CLOSED: { label: "Sudah Ditebus (CLOSED)", tone: "emerald" },
  CANCELLED: { label: "Dibatalkan", tone: "rose" },
};

async function PrescriptionListLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const parsed = prescriptionListQuery.safeParse({
    q: typeof sp.q === "string" ? sp.q || undefined : undefined,
    status: typeof sp.status === "string" ? sp.status || undefined : undefined,
    page: typeof sp.page === "string" ? sp.page : "1",
  });
  const query = parsed.success ? parsed.data : { page: 1, pageSize: 25 };

  const ctx = await getPageApotekContext();
  const { items, meta } = await listPrescriptions(ctx, query);

  const statusTabs: { key: string; label: string }[] = [
    { key: "", label: "Semua Status" },
    { key: "OPEN", label: "OPEN (Belum Tebus)" },
    { key: "CLOSED", label: "CLOSED (Selesai)" },
    { key: "CANCELLED", label: "Dibatalkan" },
  ];

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.q) params.set("q", query.q);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/resep?${qs}` : "/resep";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 border-b border-border">
        {statusTabs.map((t) => {
          const active = (query.status ?? "") === t.key;
          return (
            <Link
              key={t.key || "ALL"}
              href={t.key ? `/resep?status=${t.key}` : "/resep"}
              className={`-mb-px border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada data resep"
          description="Buat draft resep baru (non-racik maupun racikan). Stok tidak akan terpotong sampai resep ditebus di Kasir POS."
          action={
            <Link
              href="/resep/baru"
              className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
            >
              <Plus className="h-4 w-4" />
              Buat Resep Baru
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto erp-card">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
                <tr>
                  <th className="px-4 py-3.5">Kode &amp; Tanggal</th>
                  <th className="px-4 py-3.5">Pasien</th>
                  <th className="px-4 py-3.5">Dokter &amp; SIP</th>
                  <th className="px-4 py-3.5">Komposisi</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Total Resep</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((rx) => {
                  const st = STATUS_BADGE[rx.handlingStatus];
                  return (
                    <tr key={rx.id} className="hover:bg-surface-subtle/80">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/resep/${rx.id}`}
                            className="font-mono font-semibold text-foreground hover:text-heading"
                          >
                            {rx.prescriptionCode}
                          </Link>
                          {rx.hasSipnap && <Badge tone="purple">SIPNAP</Badge>}
                        </div>
                        <p className="text-[11px] tabular-nums text-quiet">
                          {rx.prescriptionDate} · {rx.name}
                        </p>
                      </td>
                      <td className="px-3 py-2 font-medium text-foreground">
                        {rx.customerName}
                      </td>
                      <td className="px-3 py-2 text-foreground-secondary">
                        <div>{rx.physicianName}</div>
                        <div className="font-mono text-[11px] text-quiet">
                          SIP: {rx.physicianSip}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {rx.itemCount} obat · {rx.concoctionCount} racikan
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                        {formatRupiah(rx.grandTotal)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link
                          href={`/resep/${rx.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                        >
                          <Eye className="h-3 w-3" />
                          Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} buildHref={buildPageHref} />
        </div>
      )}
    </div>
  );
}

export default function ResepPage(props: PageProps<"/resep">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Pelayanan Resep &amp; Racikan
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Kelola antrean resep dokter (OPEN) dan template racikan tanpa memotong stok sebelum checkout kasir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/resep/racikan"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground-secondary shadow-2xs transition-colors hover:bg-surface-subtle"
          >
            <FlaskConical className="h-4 w-4" />
            Template Racikan
          </Link>
          <Link
            href="/resep/baru"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            Buat Resep Baru
          </Link>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PrescriptionListLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
