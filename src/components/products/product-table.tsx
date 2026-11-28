import { Lock, Pencil } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Badge, DrugClassBadge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import type { ProductListQuery } from "@/lib/validation/product";
import { listProducts } from "@/server/products/queries";

function getExpireTone(dateStr: string | null): "rose" | "amber" | "slate" {
  if (!dateStr) return "slate";
  const today = new Date();
  const ed = new Date(`${dateStr}T00:00:00.000Z`);
  const diffDays = Math.ceil((ed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 30) return "rose";
  if (diffDays <= 90) return "amber";
  return "slate";
}

export async function ProductTable({ query }: { query: ProductListQuery }) {
  await connection();
  const ctx = await getApotekContext();
  const { items, meta } = await listProducts(ctx, query);

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (query.classification) params.set("classification", query.classification);
    if (query.stock !== "all") params.set("stock", query.stock);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/master/produk?${qs}` : "/master/produk";
  };

  if (items.length === 0) {
    return (
      <EmptyState
        title="Produk tidak ditemukan"
        description="Belum ada produk yang sesuai filter saat ini. Tambahkan produk baru atau ubah kata kunci pencarian."
        action={
          <Link
            href="/master/produk/baru"
            className="inline-flex h-9 items-center rounded-lg bg-primary shadow-xs transition-colors px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            + Tambah Produk Baru
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">Produk & Zat Aktif</th>
              <th className="px-3 py-2.5">SKU / Barcode</th>
              <th className="px-3 py-2.5">Golongan</th>
              <th className="px-3 py-2.5">Rak</th>
              <th className="px-3 py-2.5 text-right">Stok Aktif</th>
              <th className="px-3 py-2.5">ED Terdekat</th>
              <th className="px-3 py-2.5 text-right">Harga Dasar</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const isLow = D(item.stockTotalBase).lte(item.stockMinimum);
              const edTone = getExpireTone(item.nearestExpireDate);

              return (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/master/produk/${item.id}`}
                        className="font-semibold text-slate-900 hover:text-heading"
                      >
                        {item.name}
                      </Link>
                      {item.isPrescriptionRequired && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          <Lock className="h-2.5 w-2.5" />
                          Resep
                        </span>
                      )}
                      {!item.allowedToSell && (
                        <Badge tone="slate">Non-aktif</Badge>
                      )}
                    </div>
                    {item.zatAktif && (
                      <p className="text-[11px] text-slate-500">{item.zatAktif}</p>
                    )}
                  </td>

                  <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                    <div>{item.sku ?? "-"}</div>
                    {item.barcode && (
                      <div className="text-slate-400">{item.barcode}</div>
                    )}
                  </td>

                  <td className="px-3 py-2">
                    <DrugClassBadge classification={item.drugClassification} />
                  </td>

                  <td className="px-3 py-2 text-slate-600">
                    {item.rackLocationName ?? "-"}
                  </td>

                  <td className="px-3 py-2 text-right tabular-nums">
                    <span
                      className={`font-semibold ${
                        D(item.stockTotalBase).eq(0)
                          ? "text-rose-700"
                          : isLow
                            ? "text-amber-700"
                            : "text-slate-900"
                      }`}
                    >
                      {formatIndonesianNumber(item.stockTotalBase, 2)}{" "}
                      {item.defaultUnitLabel}
                    </span>
                    {item.largestUnitLabel && item.largestUnitQty && (
                      <p className="text-[11px] text-slate-500">
                        ≈ {formatIndonesianNumber(item.largestUnitQty, 2)}{" "}
                        {item.largestUnitLabel}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-2 tabular-nums">
                    {item.nearestExpireDate ? (
                      <Badge tone={edTone}>{item.nearestExpireDate}</Badge>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                    {item.baseSellPrice ? formatRupiah(item.baseSellPrice) : "-"}
                    <p className="text-[10px] font-normal text-slate-500">
                      / {item.defaultUnitLabel}
                    </p>
                  </td>

                  <td className="px-3 py-2 text-right">
                    <Link
                      href={`/master/produk/${item.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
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
