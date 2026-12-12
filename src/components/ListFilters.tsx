"use client";

import React from "react";
import { SearchField } from "@/components/ui";
import { cn, formatNumber } from "@/lib/format";

/** Shared search + pill-filter bar used across list pages. */
export function ListFilters({ query, onQuery, placeholder, options, value, onValue }: {
  query: string;
  onQuery: (v: string) => void;
  placeholder: string;
  options: Array<{ id: string; label: string; count: number }>;
  value: string;
  onValue: (v: string) => void;
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
      <SearchField value={query} onChange={onQuery} placeholder={placeholder} className="flex-1 min-w-0" />
      {options.length > 1 && (
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 lg:pb-0">
          {options.map((o) => (
            <button key={o.id} type="button" onClick={() => onValue(o.id)}
              className={cn("shrink-0 h-10 px-4 rounded-full text-[13px] font-bold border transition-colors",
                value === o.id ? "bg-primary text-white border-primary" : "bg-surface text-body-2 border-line hover:bg-fill")}>
              {o.label} <span className="opacity-70 tabular-nums">{formatNumber(o.count)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Builds pill options from a field, prefixed with an "all" option. */
export function optionsFrom<T>(items: T[], key: (t: T) => string, label: (k: string) => string = (k) => k) {
  const counts = new Map<string, number>();
  items.forEach((i) => counts.set(key(i), (counts.get(key(i)) ?? 0) + 1));
  return [{ id: "all", label: "همه", count: items.length }, ...[...counts].map(([id, count]) => ({ id, label: label(id), count }))];
}
