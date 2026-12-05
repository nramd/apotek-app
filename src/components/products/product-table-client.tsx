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
import {
  EmptyState,
  SortableTh,
  TableContainer,
} from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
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

  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(items, {
    name: (it) => it.name,
    classification: (it) => it.drugClassification,
    stock: (it) => Number(it.stockTotalBase),
    expiry: (it) => it.nearestExpireDate ?? "9999-99-99",
    hna: (it) => Number(it.priceBuyRef),
    sell: (it) => (it.baseSellPrice ? Number(it.baseSellPrice) : 0),
  });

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
            className="inline-flex h-9.5 items-center rounded-[10px] bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            + Tambah Produk Baru
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <TableContainer>
        <table className="min-w-full divide-y divide-border text-[13px]">
          <thead className="border-b border-border bg-surface">
            <tr>
              <SortableTh
                label="Obat & Zat Aktif"
                active={sortKey === "name"}
                direction={sortDir}
                onClick={() => toggleSort("name")}
              />
              <SortableTh
                label="Golongan"
                active={sortKey === "classification"}
                direction={sortDir}
                onClick={() => toggleSort("classification")}
              />
              <SortableTh
                label="Stok Multi-Satuan"
                align="right"
                active={sortKey === "stock"}
                direction={sortDir}
                onClick={() => toggleSort("stock")}
              />
              <SortableTh
                label="Batch FEFO #1"
                active={sortKey === "expiry"}
                direction={sortDir}
                onClick={() => toggleSort("expiry")}
              />
              <SortableTh
                label="HNA / HPP"
                align="right"
                active={sortKey === "hna"}
                direction={sortDir}
                onClick={() => toggleSort("hna")}
              />
              <SortableTh
                label="Harga Jual"
                align="right"
                active={sortKey === "sell"}
                direction={sortDir}
                onClick={() => toggleSort("sell")}
              />
              <th className="px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sortedItems.map((item) => {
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
                  className="transition-colors hover:bg-surface-subtle/70"
                >
                  {/* 1. Obat & Zat Aktif + SKU/Rak */}
                  <td className="px-4 py-3.5">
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
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerState({ productId: item.id, tab: "mutations" })
                        }
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[9px] border border-border-strong bg-surface px-3 text-xs font-semibold text-primary transition-colors hover:border-primary-border hover:bg-primary-soft/60"
                      >
                        <FileClock className="h-3.5 w-3.5" aria-hidden="true" />
                        Kartu Stok
                      </button>
                      <Link
                        href={`/master/produk/${item.id}`}
                        className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[9px] border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-subtle"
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
      </TableContainer>

      <Pagination meta={meta} buildHref={buildPageHref} />

      <StockCardDrawer
        productId={drawerState?.productId ?? null}
        initialTab={drawerState?.tab ?? "fefo"}
        onClose={() => setDrawerState(null)}
      />
    </div>
  );
}
