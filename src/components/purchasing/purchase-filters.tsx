"use client";

import { PaymentMethod } from "@prisma/client";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Input, Select } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/switch";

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
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="relative min-w-0 w-full sm:min-w-[220px] sm:flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-quiet"
          aria-hidden="true"
        />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nomor faktur, PO, atau nama supplier PBF..."
          className="h-10 bg-surface pl-9 pr-9 shadow-[0_1px_2px_rgb(16_18_35/0.03)]"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              pushFilters({ q: "", paymentMethod, includeVoided });
            }}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-3 cursor-pointer text-quiet hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Filter metode bayar"
          value={paymentMethod}
          onChange={(e) => {
            const next = e.target.value;
            setPaymentMethod(next);
            pushFilters({ q, paymentMethod: next, includeVoided });
          }}
          className="h-10 w-44 bg-surface shadow-[0_1px_2px_rgb(16_18_35/0.03)]"
        >
          <option value="">Semua Metode</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </Select>

        <div className="flex h-10 items-center rounded-[10px] border border-border-strong bg-surface px-3 shadow-[0_1px_2px_rgb(16_18_35/0.03)]">
          <Switch
            size="sm"
            label="Tampilkan Void"
            checked={includeVoided}
            onCheckedChange={(next) => {
              setIncludeVoided(next);
              pushFilters({ q, paymentMethod, includeVoided: next });
            }}
          />
        </div>
      </div>
    </form>
  );
}
