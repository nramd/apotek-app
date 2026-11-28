import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PurchaseFilters } from "@/components/purchasing/purchase-filters";
import { PurchaseTable } from "@/components/purchasing/purchase-table";
import { TableSkeleton } from "@/components/ui/table-shell";
import { purchaseListQuery } from "@/lib/validation/purchasing";

async function PurchaseListContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParamsPromise;
  const rawQ = typeof sp.q === "string" ? sp.q : "";
  const rawPm = typeof sp.paymentMethod === "string" ? sp.paymentMethod : "";
  const rawIncludeVoided =
    typeof sp.includeVoided === "string" ? sp.includeVoided : "true";
  const rawPage = typeof sp.page === "string" ? sp.page : "1";

  const parsed = purchaseListQuery.safeParse({
    q: rawQ || undefined,
    paymentMethod: rawPm || undefined,
    includeVoided: rawIncludeVoided !== "false",
    page: rawPage,
  });

  const query = parsed.success
    ? parsed.data
    : { page: 1, pageSize: 25, includeVoided: true };

  return (
    <div className="space-y-4">
      <PurchaseFilters
        initialQ={query.q ?? ""}
        initialPaymentMethod={query.paymentMethod ?? ""}
        initialIncludeVoided={query.includeVoided}
      />
      <PurchaseTable query={query} />
    </div>
  );
}

export default function PembelianPage(props: PageProps<"/pembelian">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Pembelian & Penerimaan Faktur
          </h1>
          <p className="text-xs text-slate-500">
            Catat faktur supplier, konversi satuan ke stok dasar FEFO, hitung pajak & HPP, serta posting jurnal otomatis.
          </p>
        </div>

        <Link
          href="/pembelian/baru"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary shadow-xs transition-colors px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Terima Faktur Baru
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchaseListContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
