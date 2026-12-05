import { ContactType } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import type { ContactTabKey } from "@/components/contacts/contact-filters";
import { CustomerForm } from "@/components/contacts/customer-form";
import { PhysicianForm } from "@/components/contacts/physician-form";
import { SupplierForm } from "@/components/contacts/supplier-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { AppError } from "@/lib/api/errors";
import { getContactDetail } from "@/server/contacts/queries";
import { listCustomerCategories } from "@/server/master/queries";

const TYPE_TO_TAB: Record<ContactType, ContactTabKey> = {
  SUPPLIER: "supplier",
  CUSTOMER: "pasien",
  PHYSICIAN: "dokter",
};

async function EditContactLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }

  let contact;
  try {
    contact = await getContactDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const tab = TYPE_TO_TAB[contact.contactType];
  const customerCategories =
    contact.contactType === ContactType.CUSTOMER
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
            Detail Kontak: {contact.name}
          </h1>
          <p className="text-xs text-muted-foreground">
            Perbarui data profil atau hapus kontak jika sudah tidak digunakan.
          </p>
        </div>
      </div>

      {contact.contactType === ContactType.SUPPLIER && (
        <SupplierForm mode="edit" contact={contact} />
      )}
      {contact.contactType === ContactType.CUSTOMER && (
        <CustomerForm
          mode="edit"
          contact={contact}
          customerCategories={customerCategories}
        />
      )}
      {contact.contactType === ContactType.PHYSICIAN && (
        <PhysicianForm mode="edit" contact={contact} />
      )}
    </div>
  );
}

export default function EditKontakPage(props: PageProps<"/master/kontak/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton rows={5} />}>
      <EditContactLoader paramsPromise={props.params} />
    </Suspense>
  );
}
