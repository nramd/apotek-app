import { ContactType } from "@prisma/client";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import type { ContactTabKey } from "@/components/contacts/contact-filters";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import type { ContactListQuery } from "@/lib/validation/contact";
import type { SupplierProfileDto } from "@/server/contacts/dto";
import { listContacts } from "@/server/contacts/queries";

function computeSupplierLegalityBadge(supplier: SupplierProfileDto | null) {
  if (!supplier) return <Badge tone="slate">Belum lengkap</Badge>;
  const dates = [
    supplier.sipaExpiredAt,
    supplier.goodPracticeCertificateExpiredAt,
    supplier.businessPermitExpiredAt,
  ].filter((d): d is string => Boolean(d));

  if (dates.length === 0) {
    return <Badge tone="slate">Belum diisi</Badge>;
  }

  const today = new Date();
  let minDays = Infinity;
  for (const d of dates) {
    const dt = new Date(`${d}T00:00:00.000Z`);
    const days = Math.ceil((dt.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (days < minDays) minDays = days;
  }

  if (minDays < 0) return <Badge tone="rose">Izin Kedaluwarsa</Badge>;
  if (minDays <= 60) return <Badge tone="amber">Segera Perpanjang</Badge>;
  return <Badge tone="emerald">Izin Aktif</Badge>;
}

function computeAgeLabel(birthDate: string | null | undefined): string {
  if (!birthDate) return "-";
  const dob = new Date(`${birthDate}T00:00:00.000Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 ? `${age} th` : "-";
}

export async function ContactTable({
  tab,
  query,
}: {
  tab: ContactTabKey;
  query: ContactListQuery;
}) {
  await connection();
  const ctx = await getApotekContext();
  const { items, meta } = await listContacts(ctx, query);

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    params.set("tab", tab);
    if (query.q) params.set("q", query.q);
    if (page > 1) params.set("page", String(page));
    return `/master/kontak?${params.toString()}`;
  };

  if (items.length === 0) {
    return (
      <EmptyState
        title="Belum ada data kontak"
        description="Data kontak pada kategori ini masih kosong atau tidak sesuai kata kunci pencarian."
        action={
          <Link
            href={`/master/kontak/baru?tab=${tab}`}
            className="inline-flex h-9.5 items-center rounded-[10px] bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
          >
            + Tambah Kontak
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="erp-card overflow-x-auto">
        <table className="min-w-full divide-y divide-border text-[13px]">
          <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
            {query.type === ContactType.SUPPLIER && (
              <tr>
                <th className="px-4 py-3.5">Supplier / PBF</th>
                <th className="px-4 py-3.5">Kode PBF & NPWP</th>
                <th className="px-4 py-3.5 text-right">TOP</th>
                <th className="px-4 py-3.5 text-right">Min. Order</th>
                <th className="px-4 py-3.5 text-right">Retur ED</th>
                <th className="px-4 py-3.5">Legalitas</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            )}
            {query.type === ContactType.CUSTOMER && (
              <tr>
                <th className="px-4 py-3.5">No. RM (EMR)</th>
                <th className="px-4 py-3.5">Kode Kontak</th>
                <th className="px-4 py-3.5">Nama Pasien</th>
                <th className="px-4 py-3.5">L/P · Umur</th>
                <th className="px-4 py-3.5">Telepon</th>
                <th className="px-4 py-3.5">Member</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            )}
            {query.type === ContactType.PHYSICIAN && (
              <tr>
                <th className="px-4 py-3.5">Nama Dokter</th>
                <th className="px-4 py-3.5">No. SIP</th>
                <th className="px-4 py-3.5">Spesialisasi</th>
                <th className="px-4 py-3.5">Telepon</th>
                <th className="px-4 py-3.5">Status SIPNAP</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => {
              if (query.type === ContactType.SUPPLIER) {
                const s = item.supplier;
                return (
                  <tr key={item.id} className="hover:bg-surface-subtle/80">
                    <td className="px-3 py-2">
                      <Link
                        href={`/master/kontak/${item.id}`}
                        className="font-semibold text-foreground hover:text-heading"
                      >
                        {item.name}
                      </Link>
                      {item.phone && (
                        <p className="text-[11px] text-muted-foreground">{item.phone}</p>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                      <div>{s?.pbfCode ?? "-"}</div>
                      {s?.npwp && (
                        <div className="text-quiet">NPWP: {s.npwp}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
                      {s?.creditPaymentDueInDays ?? 0} hari
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
                      {formatRupiah(s?.minimalOrder ?? "0")}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
                      {s?.returnBeforeExpiredInMonths ?? 0} bln
                    </td>
                    <td className="px-3 py-2">
                      {computeSupplierLegalityBadge(s)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        href={`/master/kontak/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                      >
                        <Pencil className="h-3 w-3" />
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              }

              if (query.type === ContactType.CUSTOMER) {
                const c = item.customer;
                return (
                  <tr key={item.id} className="hover:bg-surface-subtle/80">
                    <td className="px-3 py-2 font-mono font-semibold text-primary">
                      {c?.medicalRecordCode ?? "-"}
                    </td>
                    <td className="px-3 py-2 font-mono text-muted-foreground">
                      {c?.contactCode ?? "-"}
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/master/kontak/${item.id}`}
                        className="font-semibold text-foreground hover:text-heading"
                      >
                        {item.name}
                      </Link>
                      {item.address && (
                        <p className="max-w-xs truncate text-[11px] text-muted-foreground">
                          {item.address}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-foreground-secondary">
                      {c?.sex ?? "-"} · {computeAgeLabel(c?.birthDate)}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {item.phone ?? "-"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {c?.memberId ? (
                        <Badge tone="sky">
                          {c.membershipCode ? `${c.membershipCode} · ` : ""}
                          {c.memberId}
                        </Badge>
                      ) : (
                        <span className="text-quiet">Umum</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        href={`/master/kontak/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                      >
                        <Pencil className="h-3 w-3" />
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              }

              const p = item.physician;
              const sipnapReady = Boolean(item.address?.trim() && p?.sip?.trim());
              return (
                <tr key={item.id} className="hover:bg-surface-subtle/80">
                  <td className="px-3 py-2">
                    <Link
                      href={`/master/kontak/${item.id}`}
                      className="font-semibold text-foreground hover:text-heading"
                    >
                      {item.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-foreground">
                    {p?.sip ?? "-"}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {p?.specialization ?? "-"}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {item.phone ?? "-"}
                  </td>
                  <td className="px-3 py-2">
                    {sipnapReady ? (
                      <Badge tone="emerald">Siap SIPNAP</Badge>
                    ) : (
                      <Badge tone="amber">Belum lengkap SIPNAP</Badge>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Link
                      href={`/master/kontak/${item.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                    >
                      <Pencil className="h-3 w-3" />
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
  );
}
