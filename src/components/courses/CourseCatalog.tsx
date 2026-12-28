"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpDown, BookOpen, Clock, Layers, ListTree, Trash2, User } from "lucide-react";
import { EmptyState, SearchField } from "@/components/ui";
import { cn, formatNumber } from "@/lib/format";

export interface CatalogCourse {
  id: string;
  code: string;
  title: string;
  description: string;
  coverImage: string;
  status: string;
  progressPercent: number;
  instructorName: string | null;
  classesCount: number;
  syllabusJson: Array<{ durationHours: number }>;
}

const STATUS_TABS = [
  { id: "all", label: "همه" },
  { id: "published", label: "منتشرشده" },
  { id: "draft", label: "پیش‌نویس" },
  { id: "archived", label: "آرشیو" },
] as const;

const SORTS = { recent: "پیش‌فرض", title: "عنوان", progress: "بیشترین پیشرفت", classes: "بیشترین کلاس" } as const;
type SortKey = keyof typeof SORTS;

const STATUS_STYLE: Record<string, string> = {
  published: "bg-success text-white",
  draft: "bg-warning text-white",
  archived: "bg-ink-3 text-white",
};

export function CourseCatalog({ courses, canManage, onOpen, onDelete }: {
  courses: CatalogCourse[];
  canManage: boolean;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("recent");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: courses.length };
    courses.forEach((x) => { c[x.status] = (c[x.status] ?? 0) + 1; });
    return c;
  }, [courses]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = courses.filter((c) =>
      (status === "all" || c.status === status) &&
      (!q || [c.title, c.code, c.instructorName ?? "", c.description].some((v) => v.toLowerCase().includes(q)))
    );
    if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title, "fa"));
    if (sort === "progress") list.sort((a, b) => b.progressPercent - a.progressPercent);
    if (sort === "classes") list.sort((a, b) => b.classesCount - a.classesCount);
    return list;
  }, [courses, query, status, sort]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SearchField value={query} onChange={setQuery} placeholder="جست‌وجو در عنوان، کد یا مدرس…" className="flex-1 min-w-0" />
        <div className="chips-scroll flex items-center gap-2 -mx-1 px-1 pb-1 lg:pb-0">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatus(t.id)}
              className={cn(
                "shrink-0 h-10 px-4 rounded-full text-[13px] font-bold border transition-colors",
                status === t.id ? "bg-primary text-white border-primary shadow-[var(--shadow-sm)]" : "bg-surface text-body-2 border-line hover:bg-fill"
              )}
            >
              {t.label} <span className="opacity-70 tabular-nums">{formatNumber(counts[t.id] ?? 0)}</span>
            </button>
          ))}
          <label className="shrink-0 relative inline-flex items-center">
            <ArrowUpDown className="w-4 h-4 absolute start-3 text-ink-3 pointer-events-none" aria-hidden="true" />
            <span className="sr-only">مرتب‌سازی</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-10 ps-9 pe-3 rounded-full border border-line bg-surface text-[13px] font-bold text-body-2 appearance-none cursor-pointer"
            >
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={BookOpen} title="دوره‌ای با این مشخصات پیدا نشد" description="عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {visible.map((c, i) => (
            <CourseCard key={c.id} course={c} index={i} canManage={canManage} onOpen={onOpen} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  );
}

function CourseCard({ course: c, index, canManage, onOpen, onDelete }: {
  course: CatalogCourse; index: number; canManage: boolean; onOpen: (id: string) => void; onDelete: (id: string) => void;
}) {
  const hours = c.syllabusJson.reduce((s, m) => s + (m.durationHours || 0), 0);
  return (
    <article
      className="animate-rise group surface-card overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-lg)]"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <button type="button" onClick={() => onOpen(c.id)} className="cover-art relative h-44 overflow-hidden text-start" aria-label={`سرفصل‌های ${c.title}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.coverImage} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark/70 via-dark/10 to-transparent" />
        <span className="absolute top-3 start-3 px-2.5 py-1 rounded-lg bg-surface/95 text-ink text-[11px] font-mono font-bold ltr-num">{c.code}</span>
        <span className={cn("absolute top-3 end-3 px-2.5 py-1 rounded-full text-[10px] font-bold", STATUS_STYLE[c.status] ?? STATUS_STYLE.archived)}>
          {c.status === "published" ? "منتشرشده" : c.status === "draft" ? "پیش‌نویس" : "آرشیو"}
        </span>
        <h3 className="absolute bottom-3 inset-x-4 text-white text-base font-extrabold leading-snug line-clamp-2 drop-shadow">{c.title}</h3>
      </button>

      <div className="p-5 flex-1 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-body-3">
          <span className="inline-flex items-center gap-1.5 min-w-0"><User className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{c.instructorName ?? "مدرس تعیین نشده"}</span></span>
          <span className="inline-flex items-center gap-1.5"><Layers className="w-3.5 h-3.5" />{formatNumber(c.classesCount)} کلاس</span>
          {hours > 0 && <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{formatNumber(hours)} ساعت</span>}
        </div>
        <p className="text-[13px] text-body-2 leading-relaxed line-clamp-2 flex-1">{c.description}</p>

        <div>
          <div className="flex items-center justify-between text-[11px] text-body-3 mb-1.5">
            <span>پیشرفت دوره</span>
            <span className="font-bold text-ink tabular-nums">{formatNumber(c.progressPercent)}٪</span>
          </div>
          <div className="h-2 rounded-full bg-track overflow-hidden">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--color-primary),var(--color-secondary))] transition-[width] duration-700" style={{ width: `${c.progressPercent}%` }} />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button type="button" onClick={() => onOpen(c.id)} className="flex-1 h-10 rounded-xl bg-primary-soft text-primary text-[13px] font-bold inline-flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-colors">
            <ListTree className="w-4 h-4" /> سرفصل‌ها
          </button>
          {canManage && (
            <button type="button" onClick={() => onDelete(c.id)} aria-label="آرشیو دوره" title="آرشیو دوره" className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-ink-3 hover:text-danger hover:bg-danger-soft transition-colors">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
