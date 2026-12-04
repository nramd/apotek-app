"use client";

import { FileClock, Lock, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  StockCardDrawer,
  type StockCardDrawerTab,
} from "@/components/products/stock-card-drawer";
import {
  Badge,
  DrugClassBadge,
  ExpiryBadge,
  StockStatusBadge,
} from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/table-shell";
import type { PageMeta } from "@/lib/api/response";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import { computeMarginPercent } from "@/lib/pharmacy-semantics";
import type { ProductListQuery } from "@/lib/validation/product";
import type { ProductListItem } from "@/server/products/dto";

export function ProductTableClient({
  items,
  meta,
  query,
}: {
  items: ProductListItem[];
  meta: PageMeta;
  query: ProductListQuery;
}) {
  const [drawerState, setDrawerState] = useState<{
    productId: string;
    tab: StockCardDrawerTab;
  } | null>(null);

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
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
          >
            + Tambah Produk Baru
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5">Obat &amp; Zat Aktif</th>
              <th className="px-3 py-2.5">Golongan</th>
              <th className="px-3 py-2.5 text-right">Stok Multi-Satuan</th>
              <th className="px-3 py-2.5">Batch FEFO #1</th>
              <th className="px-3 py-2.5 text-right">HNA / HPP</th>
              <th className="px-3 py-2.5 text-right">Harga Jual</th>
              <th className="px-3.5 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => {
              const marginPct = computeMarginPercent(
                item.priceBuyRef,
                item.baseSellPrice,
              );
              const showHpp =
                item.latestUnitCost !== null &&
                !D(item.latestUnitCost).eq(D(item.priceBuyRef));
              const secondaryUnits = item.unitStocks.filter((u) => !u.isDefault);

              return (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-surface-subtle"
                >
                  {/* 1. Obat & Zat Aktif + SKU/Rak */}
                  <td className="px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/master/produk/${item.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {item.name}
                      </Link>
                      {item.isPrescriptionRequired && (
                        <Badge tone="rose">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          Resep
                        </Badge>
                      )}
                      {!item.allowedToSell && <Badge tone="slate">Non-aktif</Badge>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      {item.zatAktif && <span>{item.zatAktif}</span>}
                      <span className="font-mono text-quiet">
                        {item.sku ?? "-"}
                      </span>
                      {item.rackLocationName && (
                        <span className="rounded border border-border bg-muted px-1.5 py-0 text-[10px] font-medium text-foreground-secondary">
                          {item.rackLocationName.toLowerCase().startsWith("rak")
                            ? item.rackLocationName
                            : `Rak ${item.rackLocationName}`}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 2. Golongan Obat */}
                  <td className="px-3 py-2.5">
                    <DrugClassBadge classification={item.drugClassification} />
                  </td>

                  {/* 3. Stok Multi-Satuan */}
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    <div className="flex items-center justify-end gap-1.5">
                      <StockStatusBadge
                        stockBase={item.stockTotalBase}
                        minStock={item.stockMinimum}
                        unitLabel={item.defaultUnitLabel}
                      />
                    </div>
                    {secondaryUnits.length > 0 && (
                      <div className="mt-1 flex flex-wrap justify-end gap-1">
                        {secondaryUnits.map((u) => (
                          <span
                            key={u.label}
                            title={u.ratioLabel}
                            className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground-secondary"
                          >
                            {formatIndonesianNumber(u.qty, 2)} {u.label}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-0.5 text-[10px] text-quiet">
                      {item.activeBatchCount > 0
                        ? `${item.activeBatchCount} batch aktif`
                        : `Min stok: ${item.stockMinimum}`}
                    </div>
                  </td>

                  {/* 4. Batch FEFO #1 */}
                  <td className="px-3 py-2.5 tabular-nums">
                    {item.nearestExpireDate ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerState({ productId: item.id, tab: "fefo" })
                        }
                        className="cursor-pointer rounded-full text-left transition-opacity hover:opacity-85"
                        title="Klik untuk melihat seluruh urutan batch FEFO"
                      >
                        <ExpiryBadge
                          expireDate={item.nearestExpireDate}
                          batchCode={item.nearestBatchCode}
                        />
                      </button>
                    ) : (
                      <span className="text-[11px] text-quiet">Belum ada batch</span>
                    )}
                  </td>

                  {/* 5. HNA / HPP */}
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                    <div className="font-semibold text-foreground">
                      {formatRupiah(item.priceBuyRef)}
                    </div>
                    <div className="text-[10px] text-quiet">
                      / {item.defaultUnitLabel}
                    </div>
                    {showHpp && item.latestUnitCost && (
                      <div className="text-[10px] text-muted-foreground">
                        HPP Lot: {formatRupiah(item.latestUnitCost)}
                      </div>
                    )}
                  </td>

                  {/* 6. Harga Jual & Margin */}
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                    <div className="font-bold text-foreground">
                      {item.baseSellPrice ? formatRupiah(item.baseSellPrice) : "-"}
                      {item.baseSellPrice && (
                        <span className="text-[10px] font-normal text-quiet">
                          {" "}
                          / {item.defaultUnitLabel}
                        </span>
                      )}
                    </div>
                    {item.largestSellPrice && item.largestUnitLabel && (
                      <div className="text-[11px] text-muted-foreground">
                        {formatRupiah(item.largestSellPrice)} / {item.largestUnitLabel}
                      </div>
                    )}
                    {marginPct !== null && (
                      <div className="text-[10px] font-semibold text-primary">
                        Margin +{marginPct}%
                      </div>
                    )}
                  </td>

                  {/* 7. Aksi: Kartu Stok Drawer + Edit */}
                  <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerState({ productId: item.id, tab: "mutations" })
                        }
                        className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-border-strong bg-surface-subtle px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary"
                      >
                        <FileClock className="h-3 w-3 text-primary" aria-hidden="true" />
                        Kartu Stok
                      </button>
                      <Link
                        href={`/master/produk/${item.id}`}
                        className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] px-2 text-[11px] font-medium text-foreground-secondary transition-colors hover:bg-muted"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination meta={meta} buildHref={buildPageHref} />

      <StockCardDrawer
        productId={drawerState?.productId ?? null}
        initialTab={drawerState?.tab ?? "fefo"}
        onClose={() => setDrawerState(null)}
      />
    </div>
  );
}
