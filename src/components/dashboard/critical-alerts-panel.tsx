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
      <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <AlertTriangle
                className={`h-4 w-4 ${
                  lowStockTotalCount > 0 ? "text-rose-700" : "text-[#177a52]"
                }`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-[#15221c]">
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
                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 text-[11px] font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
              >
                <PackagePlus className="h-3 w-3 text-[#177a52]" aria-hidden="true" />
                Terima Faktur
              </Link>
              <Link
                href="/analisis/defecta"
                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg bg-[#177a52] px-2.5 text-[11px] font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
              >
                <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                Buat PO (Defecta)
              </Link>
            </div>
          </div>

          {defectaItems.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#4d5d55]">
              Seluruh stok obat berada di atas batas minimum katalog.
            </div>
          ) : (
            <div className="divide-y divide-[#dfe3e0]">
              {defectaItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs transition-colors hover:bg-[#f7f8f7]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/master/produk/${item.id}`}
                        className="truncate font-semibold text-[#15221c] hover:text-[#177a52]"
                      >
                        {item.name}
                      </Link>
                      <DrugClassBadge classification={item.drugClassification} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4d5d55]">
                      <span className="font-mono text-[#5b6b63]">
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
                      className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#cfd6d2] bg-[#f7f8f7] px-2 text-[11px] font-semibold text-[#15221c] transition-colors hover:border-[#177a52] hover:bg-[#ebf4ef]"
                    >
                      <FileClock
                        className="h-3 w-3 text-[#177a52]"
                        aria-hidden="true"
                      />
                      Kartu Stok
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#dfe3e0] bg-[#f7f8f7] px-4 py-2 text-[11px] text-[#4d5d55]">
          <span>Menampilkan prioritas stok terendah</span>
          <Link
            href="/analisis/defecta"
            className="inline-flex items-center gap-1 font-semibold text-[#177a52] hover:underline"
          >
            Semua Analisis Defecta
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Panel Kanan: Batch Mendekati / Lewat Kedaluwarsa */}
      <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Clock3
                className={`h-4 w-4 ${
                  expiringTotalCount > 0 ? "text-amber-700" : "text-[#177a52]"
                }`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-[#15221c]">
                Batch Mendekati / Lewat ED
              </h2>
              <Badge tone={expiringTotalCount > 0 ? "amber" : "emerald"}>
                {expiringTotalCount} lot ≤90h
              </Badge>
              {expiringTotalCount > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-[#4d5d55]">
                  Risiko {formatRupiah(expiringValue)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/laporan?tab=stok-ed"
                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 text-[11px] font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
              >
                Laporan ED
              </Link>
              <Link
                href="/persediaan/kadaluarsa"
                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg bg-[#177a52] px-2.5 text-[11px] font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
              >
                <Flame className="h-3 w-3" aria-hidden="true" />
                Kelola ED
              </Link>
            </div>
          </div>

          {expiringBatches.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#4d5d55]">
              Tidak ada batch stok aktif yang memasuki horizon kedaluwarsa 90 hari.
            </div>
          ) : (
            <div className="divide-y divide-[#dfe3e0]">
              {expiringBatches.map((lot) => (
                <div
                  key={lot.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs transition-colors hover:bg-[#f7f8f7]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/master/produk/${lot.productId}`}
                        className="truncate font-semibold text-[#15221c] hover:text-[#177a52]"
                      >
                        {lot.productName}
                      </Link>
                      <ExpiryBadge
                        expireDate={lot.expireDate}
                        batchCode={lot.batchCode}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4d5d55] tabular-nums">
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
                      className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#cfd6d2] bg-[#f7f8f7] px-2 text-[11px] font-semibold text-[#15221c] transition-colors hover:border-[#177a52] hover:bg-[#ebf4ef]"
                    >
                      <FileClock
                        className="h-3 w-3 text-[#177a52]"
                        aria-hidden="true"
                      />
                      Kartu Stok
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#dfe3e0] bg-[#f7f8f7] px-4 py-2 text-[11px] text-[#4d5d55]">
          <span>Urutan FEFO terdekat (≤ 90 hari)</span>
          <Link
            href="/persediaan/kadaluarsa"
            className="inline-flex items-center gap-1 font-semibold text-[#177a52] hover:underline"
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
