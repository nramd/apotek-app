import { ContactType } from "@prisma/client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  ContactFilters,
  type ContactTabKey,
} from "@/components/contacts/contact-filters";
import { ContactTable } from "@/components/contacts/contact-table";
import { AccessDenied } from "@/components/layout/access-denied";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { contactListQuery } from "@/lib/validation/contact";

const TAB_TO_TYPE: Record<ContactTabKey, ContactType> = {
  supplier: ContactType.SUPPLIER,
  pasien: ContactType.CUSTOMER,
  dokter: ContactType.PHYSICIAN,
};

const TAB_ADD_LABEL: Record<ContactTabKey, string> = {
  supplier: "Tambah Supplier",
  pasien: "Registrasi Pasien",
  dokter: "Tambah Dokter",
};

function parseTab(raw: string | string[] | undefined): ContactTabKey {
  if (raw === "pasien" || raw === "dokter") return raw;
  return "supplier";
}

async function ContactListContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="MASTER_MANAGE"
      />
    );
  }
  const sp = await searchParamsPromise;
  const tab = parseTab(sp.tab);
  const type = TAB_TO_TYPE[tab];
  const rawQ = typeof sp.q === "string" ? sp.q : "";
  const rawPage = typeof sp.page === "string" ? sp.page : "1";

  const parsed = contactListQuery.safeParse({
    type,
    q: rawQ || undefined,
    page: rawPage,
  });

  const query = parsed.success ? parsed.data : { type, page: 1, pageSize: 25 };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Master Kontak
          </h1>
          <p className="text-xs text-muted-foreground">
            Kelola Supplier/PBF, Pasien (kode CUS & EMR unik per apotek), serta Dokter (SIP).
          </p>
        </div>

        <Link
          href={`/master/kontak/baru?tab=${tab}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary shadow-xs transition-colors px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          {TAB_ADD_LABEL[tab]}
        </Link>
      </div>

      <ContactFilters
        key={`${tab}:${query.q ?? ""}`}
        activeTab={tab}
        initialQ={query.q ?? ""}
      />
      <ContactTable tab={tab} query={query} />
    </div>
  );
}

export default function MasterKontakPage(props: PageProps<"/master/kontak">) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <ContactListContent searchParamsPromise={props.searchParams} />
    </Suspense>
  );
}
