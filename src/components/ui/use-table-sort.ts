"use client";

import { useMemo, useState } from "react";

export type SortDirection = "asc" | "desc";

export function useTableSort<T, K extends string>(
  items: T[],
  accessors: Record<K, (item: T) => string | number | boolean | null | undefined>,
  initialKey: K | null = null,
  initialDir: SortDirection = "asc",
) {
  const [sortKey, setSortKey] = useState<K | null>(initialKey);
  const [sortDir, setSortDir] = useState<SortDirection>(initialDir);

  function toggleSort(key: K) {
    if (sortKey === key) {
      if (sortDir === "asc") {
        setSortDir("desc");
      } else {
        setSortKey(null);
        setSortDir("asc");
      }
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const sortedItems = useMemo(() => {
    if (!sortKey) return items;
    const accessor = accessors[sortKey];
    if (!accessor) return items;

    return [...items].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;

      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else if (typeof av === "boolean" && typeof bv === "boolean") {
        cmp = av === bv ? 0 : av ? -1 : 1;
      } else {
        cmp = String(av).localeCompare(String(bv), "id", {
          numeric: true,
          sensitivity: "base",
        });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [items, accessors, sortKey, sortDir]);

  return { sortKey, sortDir, toggleSort, sortedItems };
}
