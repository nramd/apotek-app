import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import type { ContactTabKey } from "@/components/contacts/contact-filters";
import { CustomerForm } from "@/components/contacts/customer-form";
import { PhysicianForm } from "@/components/contacts/physician-form";
import { SupplierForm } from "@/components/contacts/supplier-form";
import { AccessDenied } from "@/components/layout/access-denied";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCustomerCategories } from "@/server/master/queries";

function parseTab(raw: string | string[] | undefined): ContactTabKey {
  if (raw === "pasien" || raw === "dokter") return raw;
  return "supplier";
}

const TITLES: Record<ContactTabKey, string> = {
  supplier: "Tambah Supplier / PBF",
  pasien: "Registrasi Pasien Baru",
  dokter: "Tambah Dokter Baru",
};

async function NewContactFormLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const [ctx, sp] = await Promise.all([getPageApotekContext(), searchParamsPromise]);
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="MASTER_MANAGE"
      />
    );
  }
  const tab = parseTab(sp.tab);
  const customerCategories =
    tab === "pasien"
      ? (await listCustomerCategories(ctx)).filter((c) => c.isActive)
      : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href={`/master/kontak?tab=${tab}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface shadow-2xs transition-colors text-foreground-secondary hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            {TITLES[tab]}
          </h1>
        </div>
      </div>

      {tab === "supplier" && <SupplierForm mode="create" />}
      {tab === "pasien" && (
        <CustomerForm mode="create" customerCategories={customerCategories} />
      )}
      {tab === "dokter" && <PhysicianForm mode="create" />}
    </div>
  );
}

export default function TambahKontakPage(props: PageProps<"/master/kontak/baru">) {
  return (
    <Suspense fallback={<TableSkeleton rows={5} />}>
      <NewContactFormLoader searchParamsPromise={props.searchParams} />
    </Suspense>
  );
}
