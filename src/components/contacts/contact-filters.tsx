"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/form-controls";

export type ContactTabKey = "supplier" | "pasien" | "dokter";

const TABS: { key: ContactTabKey; label: string }[] = [
  { key: "supplier", label: "Supplier / PBF" },
  { key: "pasien", label: "Pasien / Pelanggan" },
  { key: "dokter", label: "Dokter" },
];

export function ContactFilters({
  activeTab,
  initialQ,
}: {
  activeTab: ContactTabKey;
  initialQ: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);

  function pushSearch(nextQ: string) {
    const params = new URLSearchParams();
    params.set("tab", activeTab);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    router.replace(`/master/kontak?${params.toString()}`);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (q !== initialQ) {
        pushSearch(q);
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const placeholderByTab: Record<ContactTabKey, string> = {
    supplier: "Cari nama PBF, kode PBF, NPWP, atau telepon...",
    pasien: "Cari nama pasien, No. RM (EMR...), kode CUS, atau telepon...",
    dokter: "Cari nama dokter, No. SIP, spesialisasi, atau telepon...",
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1 border-b border-border">
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <Link
              key={tab.key}
              href={`/master/kontak?tab=${tab.key}`}
              className={`-mb-px border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          pushSearch(q);
        }}
        className="erp-card p-3"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-quiet" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={placeholderByTab[activeTab]}
            className="pl-8 pr-8"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                pushSearch("");
              }}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-2.5 text-quiet hover:text-foreground-secondary"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
