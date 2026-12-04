"use client";

import { PaymentMethod } from "@prisma/client";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Checkbox, Input, Select } from "@/components/ui/form-controls";

const PAYMENT_METHODS = Object.values(PaymentMethod);

export function PurchaseFilters({
  initialQ,
  initialPaymentMethod,
  initialIncludeVoided,
}: {
  initialQ: string;
  initialPaymentMethod: string;
  initialIncludeVoided: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);
  const [paymentMethod, setPaymentMethod] = useState(initialPaymentMethod);
  const [includeVoided, setIncludeVoided] = useState(initialIncludeVoided);

  function pushFilters(next: {
    q: string;
    paymentMethod: string;
    includeVoided: boolean;
  }) {
    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.paymentMethod) params.set("paymentMethod", next.paymentMethod);
    if (!next.includeVoided) params.set("includeVoided", "false");
    const qs = params.toString();
    router.replace(qs ? `/pembelian?${qs}` : "/pembelian");
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (q !== initialQ) {
        pushFilters({ q, paymentMethod, includeVoided });
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        pushFilters({ q, paymentMethod, includeVoided });
      }}
      className="flex flex-wrap items-center gap-3 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-3"
    >
      <div className="relative min-w-[220px] flex-1">
        <Search
          className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-quiet"
          aria-hidden="true"
        />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nomor faktur, PO, atau nama supplier PBF..."
          className="bg-surface pl-8 pr-8"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              pushFilters({ q: "", paymentMethod, includeVoided });
            }}
            aria-label="Hapus pencarian"
            className="absolute right-2 top-2.5 cursor-pointer text-quiet hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <Select
        aria-label="Filter metode bayar"
        value={paymentMethod}
        onChange={(e) => {
          const next = e.target.value;
          setPaymentMethod(next);
          pushFilters({ q, paymentMethod: next, includeVoided });
        }}
        className="w-40 bg-surface"
      >
        <option value="">Semua Metode</option>
        {PAYMENT_METHODS.map((pm) => (
          <option key={pm} value={pm}>
            {pm}
          </option>
        ))}
      </Select>

      <Checkbox
        label="Tampilkan Void"
        checked={includeVoided}
        onChange={(e) => {
          const next = e.target.checked;
          setIncludeVoided(next);
          pushFilters({ q, paymentMethod, includeVoided: next });
        }}
      />
    </form>
  );
}
