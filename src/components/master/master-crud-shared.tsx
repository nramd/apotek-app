"use client";

import { Plus, Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";

export function MasterAlerts({
  errorMsg,
  successMsg,
}: {
  errorMsg: string | null;
  successMsg: string | null;
}) {
  return (
    <>
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          {successMsg}
        </div>
      )}
    </>
  );
}

export function MasterSearchToolbar({
  query,
  onQueryChange,
  placeholder,
  addLabel,
  onAdd,
  extra,
}: {
  query: string;
  onQueryChange: (val: string) => void;
  placeholder: string;
  addLabel?: string;
  onAdd?: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="erp-card flex flex-wrap items-center justify-between gap-2 p-3">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-quiet" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          className="pl-8 pr-8"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-2.5 cursor-pointer text-quiet hover:text-foreground-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {extra}
        {addLabel && onAdd && (
          <Button size="sm" onClick={onAdd}>
            <Plus className="h-3.5 w-3.5" />
            {addLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
