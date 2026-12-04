"use client";

import { DrugClassification } from "@prisma/client";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getDrugClassLabel } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form-controls";

const CLASSIFICATIONS = Object.values(DrugClassification);

const STOCK_PILLS: { id: "all" | "low" | "empty"; label: string }[] = [
  { id: "all", label: "Semua Stok" },
  { id: "low", label: "Menipis / Hampir Habis" },
  { id: "empty", label: "Stok Habis (0)" },
];

export function ProductFilters({
  initialQ,
  initialClassification,
  initialStock,
}: {
  initialQ: string;
  initialClassification: string;
  initialStock: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initialQ);
  const [classification, setClassification] = useState(initialClassification);
  const stock = initialStock;

  function pushFilters(next: {
    q: string;
    classification: string;
    stock: string;
  }) {
    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.classification) params.set("classification", next.classification);
    if (next.stock && next.stock !== "all") params.set("stock", next.stock);
    const qs = params.toString();
    router.replace(qs ? `/master/produk?${qs}` : "/master/produk");
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (q !== initialQ) {
        pushFilters({ q, classification, stock });
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleEnterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = q.trim();
    if (/^\d{6,}$/.test(trimmed)) {
      try {
        const res = await fetch(
          `/api/products?q=${encodeURIComponent(trimmed)}&pageSize=2`,
        );
        if (res.ok) {
          const json = (await res.json()) as {
            data?: { id: string; barcode: string | null }[];
          };
          if (json.data?.length === 1 && json.data[0].barcode === trimmed) {
            router.push(`/master/produk/${json.data[0].id}`);
            return;
          }
        }
      } catch {
        // fallback ke pencarian normal
      }
    }
    pushFilters({ q, classification, stock });
  }

  return (
    <form
      onSubmit={handleEnterSubmit}
      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-3"
    >
      <div className="relative min-w-[240px] flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-quiet" aria-hidden="true" />
        <Input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama obat, zat aktif, SKU, atau scan barcode (tekan /)"
          className="bg-surface pl-8 pr-8"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              pushFilters({ q: "", classification, stock });
            }}
            aria-label="Hapus pencarian"
            className="absolute right-2 top-2.5 cursor-pointer text-quiet hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
          {STOCK_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                pushFilters({ q, classification, stock: pill.id });
              }}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                stock === pill.id
                  ? "bg-primary text-[#fdfcfa]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <Select
          aria-label="Filter golongan obat"
          value={classification}
          onChange={(e) => {
            const next = e.target.value;
            setClassification(next);
            pushFilters({ q, classification: next, stock });
          }}
          className="w-44 bg-surface"
        >
          <option value="">Semua Golongan</option>
          {CLASSIFICATIONS.map((cls) => (
            <option key={cls} value={cls}>
              {getDrugClassLabel(cls)}
            </option>
          ))}
        </Select>
      </div>
    </form>
  );
}
