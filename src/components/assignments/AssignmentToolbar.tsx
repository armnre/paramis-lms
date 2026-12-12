"use client";

import React from "react";
import { SearchField } from "@/components/ui";
import { cn, formatNumber } from "@/lib/format";

export type AssignmentTab = "all" | "open" | "soon" | "overdue" | "done";

export function deadlineInfo(dueAt: string, now: number) {
  const diff = new Date(dueAt).getTime() - now;
  if (diff < 0) return { tone: "danger", label: "مهلت تمام شده", overdue: true, soon: false };
  const h = Math.floor(diff / 3_600_000);
  if (h < 48) return { tone: "warning", label: h < 1 ? "کمتر از یک ساعت مانده" : `${formatNumber(h)} ساعت مانده`, overdue: false, soon: true };
  return { tone: "success", label: `${formatNumber(Math.floor(h / 24))} روز مانده`, overdue: false, soon: false };
}

const TONES: Record<string, string> = {
  danger: "bg-danger-soft text-danger-deep",
  warning: "bg-warning-soft text-warning-deep",
  success: "bg-success-soft text-success-deep",
};

export function DeadlineChip({ dueAt, now }: { dueAt: string; now: number | null }) {
  if (now === null) return null;
  const d = deadlineInfo(dueAt, now);
  return <span className={cn("inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[11px] font-bold", TONES[d.tone])}>{d.label}</span>;
}

export function AssignmentToolbar({ query, onQuery, tab, onTab, counts, canGrade }: {
  query: string; onQuery: (v: string) => void; tab: AssignmentTab; onTab: (t: AssignmentTab) => void;
  counts: Record<AssignmentTab, number>; canGrade: boolean;
}) {
  const tabs: Array<{ id: AssignmentTab; label: string }> = [
    { id: "all", label: "همه" },
    { id: "open", label: "در جریان" },
    { id: "soon", label: "مهلت نزدیک" },
    { id: "overdue", label: "گذشته" },
    { id: "done", label: canGrade ? "نیازمند تصحیح" : "ارسال‌شده" },
  ];
  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
      <SearchField value={query} onChange={onQuery} placeholder="جست‌وجو در عنوان یا کلاس…" className="flex-1 min-w-0" />
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 lg:pb-0">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => onTab(t.id)}
            className={cn("shrink-0 h-10 px-4 rounded-full text-[13px] font-bold border transition-colors",
              tab === t.id ? "bg-primary text-white border-primary" : "bg-surface text-body-2 border-line hover:bg-fill")}>
            {t.label} <span className="opacity-70 tabular-nums">{formatNumber(counts[t.id])}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
