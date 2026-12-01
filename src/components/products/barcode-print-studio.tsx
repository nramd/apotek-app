"use client";

import { Barcode, Minus, Plus, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/form-controls";
import { formatRupiah } from "@/lib/currency";
import type { BarcodeProductRow } from "@/server/inventory/dto";

// Tabel pola Code 39 standar (9 elemen per karakter: bar, space, bar, space, ...)
const CODE39_MAP: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  "$": "nwnwnwnnn",
  "/": "nwnwnnnwn",
  "+": "nwnnnwnwn",
  "%": "nnnwnwnwn",
  "*": "nwnnwnwnn",
};

function sanitizeCode39(raw: string): string {
  const upper = raw.toUpperCase();
  let out = "";
  for (const ch of upper) {
    if (ch !== "*" && CODE39_MAP[ch]) out += ch;
  }
  return out || "ITEM";
}

function Code39Svg({ value }: { value: string }) {
  const encoded = `*${sanitizeCode39(value)}*`;
  const narrow = 1.4;
  const wide = 3.2;
  const height = 40;

  let cursor = 0;
  const rects: { x: number; w: number }[] = [];

  for (let i = 0; i < encoded.length; i++) {
    const pattern = CODE39_MAP[encoded[i]];
    if (!pattern) continue;
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === "w" ? wide : narrow;
      if (j % 2 === 0) {
        rects.push({ x: cursor, w });
      }
      cursor += w;
    }
    cursor += narrow;
  }

  return (
    <svg
      viewBox={`0 0 ${cursor} ${height}`}
      className="h-10 w-full max-w-[200px]"
      role="img"
      aria-label={`Barcode ${value}`}
    >
      {rects.map((r, idx) => (
        <rect
          key={idx}
          x={r.x}
          y={0}
          width={r.w}
          height={height}
          fill="#0f172a"
        />
      ))}
    </svg>
  );
}

export function BarcodePrintStudio({
  products,
}: {
  products: BarcodeProductRow[];
}) {
  const [query, setQuery] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    if (products[0]) init[products[0].id] = 4;
    return init;
  });
  const [showPrice, setShowPrice] = useState(true);
  const [showRack, setShowRack] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.sku?.toLowerCase().includes(q) ?? false) ||
            (p.barcode?.toLowerCase().includes(q) ?? false),
        )
      : products;
  }, [products, query]);

  const labels = useMemo(() => {
    const out: { key: string; product: BarcodeProductRow; code: string }[] = [];
    for (const p of products) {
      const qty = counts[p.id] ?? 0;
      const code = p.barcode || p.sku || p.id.slice(-8).toUpperCase();
      for (let i = 0; i < qty; i++) {
        out.push({ key: `${p.id}-${i}`, product: p, code });
      }
    }
    return out;
  }, [products, counts]);

  function setCount(id: string, next: number) {
    setCounts((prev) => ({ ...prev, [id]: Math.max(0, Math.min(100, next)) }));
  }

  return (
    <div className="space-y-4">
      {/* Kontrol non-cetak */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] print:hidden">
        <section className="erp-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Barcode className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-heading">
                1. Pilih Produk &amp; Jumlah Label
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Total dipilih: <b className="text-heading">{labels.length} label</b>
            </span>
          </div>

          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama produk, SKU, atau barcode..."
          />

          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {filtered.map((p) => {
              const qty = counts[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {p.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {p.barcode || p.sku || "Tanpa kode"}
                      {p.baseSellPrice
                        ? ` · ${formatRupiah(p.baseSellPrice)}/${p.defaultUnitLabel}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCount(p.id, qty - 1)}
                      aria-label="Kurangi jumlah label"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-200 bg-surface-subtle hover:bg-slate-100"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-8 text-center font-mono font-bold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCount(p.id, qty + 1)}
                      aria-label="Tambah jumlah label"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-200 bg-surface-subtle hover:bg-slate-100"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="erp-card flex flex-col justify-between p-4 space-y-4">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-heading">
              2. Opsi Tampilan Label &amp; Cetak
            </h2>
            <div className="space-y-2">
              <Checkbox
                label="Tampilkan Harga Jual Dasar pada label"
                checked={showPrice}
                onChange={(e) => setShowPrice(e.target.checked)}
              />
              <Checkbox
                label="Tampilkan Lokasi Rak"
                checked={showRack}
                onChange={(e) => setShowRack(e.target.checked)}
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Format barcode menggunakan vektor SVG Code-39 agar tetap tajam saat dicetak pada printer label maupun kertas A4.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCounts({})}
              disabled={labels.length === 0}
            >
              Reset Pilihan
            </Button>
            <Button
              disabled={labels.length === 0}
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Cetak {labels.length} Label
            </Button>
          </div>
        </section>
      </div>

      {/* Area Pratinjau & Cetak */}
      <section className="erp-card p-4 print:border-0 print:p-0 print:shadow-none">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 print:hidden">
          Pratinjau Grid Label Barcode
        </h2>

        {labels.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500 print:hidden">
            Tambahkan jumlah label pada minimal 1 produk di sebelah kiri untuk melihat pratinjau.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-2">
            {labels.map((item) => (
              <div
                key={item.key}
                className="flex flex-col items-center justify-between rounded-lg border border-dashed border-slate-300 bg-white p-2.5 text-center break-inside-avoid print:border-slate-400"
              >
                <p className="line-clamp-1 text-[11px] font-bold text-slate-900">
                  {item.product.name}
                </p>
                <div className="my-1 flex justify-center">
                  <Code39Svg value={item.code} />
                </div>
                <p className="font-mono text-[10px] tracking-wider text-slate-700">
                  {item.code}
                </p>
                <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-600">
                  {showPrice && item.product.baseSellPrice && (
                    <span className="font-bold text-slate-900">
                      {formatRupiah(item.product.baseSellPrice)}/
                      {item.product.defaultUnitLabel}
                    </span>
                  )}
                  {showRack && item.product.rackName && (
                    <span className="text-slate-500">
                      · {item.product.rackName}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
