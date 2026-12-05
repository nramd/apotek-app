"use client";

import type { DrugClassification } from "@prisma/client";
import {
  AlertTriangle,
  ArrowRight,
  Clock3,
  FileClock,
  Flame,
  PackagePlus,
  ShoppingBag,
} from "lucide-react";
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
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";

export type CriticalDefectaAlertItem = {
  id: string;
  name: string;
  sku: string | null;
  drugClassification: DrugClassification;
  stockTotalBase: string;
  stockMinimum: number;
  unitLabel: string;
};

export type ExpiringBatchAlertItem = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  batchCode: string;
  warehouseName: string;
  expireDate: string;
  daysLeft: number;
  qtyRemaining: string;
  unitLabel: string;
  stockValue: string;
};

export function CriticalAlertsPanel({
  defectaItems,
  lowStockTotalCount,
  expiringBatches,
  expiringTotalCount,
  expiringValue,
  openPoCount,
}: {
  defectaItems: CriticalDefectaAlertItem[];
  lowStockTotalCount: number;
  expiringBatches: ExpiringBatchAlertItem[];
  expiringTotalCount: number;
  expiringValue: string;
  openPoCount: number;
}) {
  const [drawerState, setDrawerState] = useState<{
    productId: string;
    tab: StockCardDrawerTab;
  } | null>(null);

  return (
    <section
      aria-label="Panel Peringatan Kritis Operasional"
      className="grid gap-4 lg:grid-cols-2"
    >
      {/* Panel Kiri: Obat Defecta (Stok Habis / Menipis) */}
      <div className="erp-card flex flex-col justify-between overflow-hidden">
        <div>
          <div className="provenance-band flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <AlertTriangle
                className={`h-4 w-4 ${
                  lowStockTotalCount > 0 ? "text-status-danger" : "text-status-success"
                }`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-heading">
                Peringatan Obat Defecta
              </h2>
              <Badge tone={lowStockTotalCount > 0 ? "rose" : "emerald"}>
                {lowStockTotalCount} SKU
              </Badge>
              {openPoCount > 0 && (
                <Link href="/pembelian/pesanan">
                  <Badge tone="sky">{openPoCount} PO aktif</Badge>
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/pembelian/baru"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[9px] border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
              >
                <PackagePlus className="h-3 w-3 text-primary" aria-hidden="true" />
                Terima Faktur
              </Link>
              <Link
                href="/analisis/defecta"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[9px] bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                Buat PO (Defecta)
              </Link>
            </div>
          </div>

          {defectaItems.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              Seluruh stok obat berada di atas batas minimum katalog.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {defectaItems.map((item) => {
                const isOut = Number(item.stockTotalBase) <= 0;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs transition-colors ${
                      isOut
                        ? "bg-status-danger-soft/35 hover:bg-status-danger-soft/65"
                        : "hover:bg-surface-subtle"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isOut ? "bg-status-danger" : "bg-status-warning"
                          }`}
                        />
                        <Link
                          href={`/master/produk/${item.id}`}
                          className="truncate font-semibold text-foreground hover:text-primary"
                        >
                          {item.name}
                        </Link>
                        <DrugClassBadge classification={item.drugClassification} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-3.5 text-[11px] text-muted-foreground">
                        <span className="font-mono text-quiet">
                          {item.sku ?? "-"}
                        </span>
                        <span className="tabular-nums">
                          Min stok: {item.stockMinimum} {item.unitLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <StockStatusBadge
                        stockBase={item.stockTotalBase}
                        minStock={item.stockMinimum}
                        unitLabel={item.unitLabel}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerState({ productId: item.id, tab: "mutations" })
                        }
                        className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-border-strong bg-surface-subtle px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                      >
                        <FileClock
                          className="h-3 w-3 text-primary"
                          aria-hidden="true"
                        />
                        Kartu Stok
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-subtle px-4 py-2.5 text-[11px] text-muted-foreground">
          <span>Menampilkan prioritas stok terendah</span>
          <Link
            href="/analisis/defecta"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            Semua Analisis Defecta
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Panel Kanan: Batch Mendekati / Lewat Kedaluwarsa */}
      <div className="erp-card flex flex-col justify-between overflow-hidden">
        <div>
          <div className="provenance-band flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Clock3
                className={`h-4 w-4 ${
                  expiringTotalCount > 0 ? "text-status-warning" : "text-status-success"
                }`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-heading">
                Batch Mendekati / Lewat ED
              </h2>
              <Badge tone={expiringTotalCount > 0 ? "amber" : "emerald"}>
                {expiringTotalCount} lot ≤90h
              </Badge>
              {expiringTotalCount > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                  Risiko {formatRupiah(expiringValue)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/laporan?tab=stok-ed"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[9px] border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
              >
                Laporan ED
              </Link>
              <Link
                href="/persediaan/kadaluarsa"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[9px] bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <Flame className="h-3 w-3" aria-hidden="true" />
                Kelola ED
              </Link>
            </div>
          </div>

          {expiringBatches.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              Tidak ada batch stok aktif yang memasuki horizon kedaluwarsa 90 hari.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {expiringBatches.map((lot) => {
                const isCritical = lot.daysLeft <= 30;
                return (
                  <div
                    key={lot.id}
                    className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs transition-colors ${
                      isCritical
                        ? "bg-status-danger-soft/35 hover:bg-status-danger-soft/65"
                        : "hover:bg-surface-subtle"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isCritical ? "bg-status-danger" : "bg-status-warning"
                          }`}
                        />
                        <Link
                          href={`/master/produk/${lot.productId}`}
                          className="truncate font-semibold text-foreground hover:text-primary"
                        >
                          {lot.productName}
                        </Link>
                        <ExpiryBadge
                          expireDate={lot.expireDate}
                          batchCode={lot.batchCode}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-3.5 text-[11px] text-muted-foreground tabular-nums">
                        <span>{lot.warehouseName}</span>
                        <span>
                          · Sisa {formatIndonesianNumber(lot.qtyRemaining, 2)}{" "}
                          {lot.unitLabel}
                        </span>
                        <span>· HPP {formatRupiah(lot.stockValue)}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerState({ productId: lot.productId, tab: "fefo" })
                        }
                        className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-border-strong bg-surface-subtle px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                      >
                        <FileClock
                          className="h-3 w-3 text-primary"
                          aria-hidden="true"
                        />
                        Kartu Stok
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-subtle px-4 py-2.5 text-[11px] text-muted-foreground">
          <span>Urutan FEFO terdekat (≤ 90 hari)</span>
          <Link
            href="/persediaan/kadaluarsa"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            Semua Batch ED
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <StockCardDrawer
        productId={drawerState?.productId ?? null}
        initialTab={drawerState?.tab ?? "fefo"}
        onClose={() => setDrawerState(null)}
      />
    </section>
  );
}
