"use client";

import { DrugClassification } from "@prisma/client";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getDrugClassLabel } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form-controls";

const CLASSIFICATIONS = Object.values(DrugClassification);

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
  const [stock, setStock] = useState(initialStock);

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
          if (
            json.data?.length === 1 &&
            json.data[0].barcode === trimmed
          ) {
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
      className="flex flex-wrap items-center gap-2 erp-card p-3"
    >
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
        <Input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama obat, zat aktif, SKU, atau scan barcode (tekan /)"
          className="pl-8 pr-8"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              pushFilters({ q: "", classification, stock });
            }}
            aria-label="Hapus pencarian"
            className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Select
        aria-label="Filter golongan obat"
        value={classification}
        onChange={(e) => {
          const next = e.target.value;
          setClassification(next);
          pushFilters({ q, classification: next, stock });
        }}
        className="w-44"
      >
        <option value="">Semua Golongan</option>
        {CLASSIFICATIONS.map((cls) => (
          <option key={cls} value={cls}>
            {getDrugClassLabel(cls)}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter status stok"
        value={stock}
        onChange={(e) => {
          const next = e.target.value;
          setStock(next);
          pushFilters({ q, classification, stock: next });
        }}
        className="w-44"
      >
        <option value="all">Semua Status Stok</option>
        <option value="low">Stok Menipis / Habis</option>
        <option value="empty">Stok Kosong (0)</option>
      </Select>
    </form>
  );
}
