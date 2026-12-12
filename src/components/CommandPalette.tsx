"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/format";

export interface CommandItem {
  href: string;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  search?: string;
}

/** Global quick-search (Ctrl/⌘+K or "/"): jump to any page the user can access. */
export function CommandPalette({ items, open, onOpenChange }: {
  items: CommandItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setQuery("");
      setIndex(0);
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.label.toLowerCase().includes(q) || (i.search ?? "").toLowerCase().includes(q));
  }, [items, query]);

  if (!open) return null;

  const go = (item?: CommandItem) => {
    if (!item) return;
    onOpenChange(false);
    router.push(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(results[index]); }
    else if (e.key === "Escape") onOpenChange(false);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center p-3 pt-[12vh] bg-dark/40 backdrop-blur-sm animate-[fadeIn_.15s_ease]" onClick={() => onOpenChange(false)}>
      <div role="dialog" aria-modal="true" aria-label="جست‌وجوی سریع" className="w-full max-w-xl rounded-2xl bg-surface shadow-[var(--shadow-xl)] border border-line overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
          <Search className="w-5 h-5 text-ink-3" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
            onKeyDown={onKeyDown}
            placeholder="کجا بریم؟ دوره، کلاس، آزمون، ضبط…"
            className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-ink placeholder:text-ink-3"
          />
          <kbd className="hidden sm:inline text-[10px] font-mono text-ink-3 border border-line rounded px-1.5 py-0.5">ESC</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {results.length === 0 && <li className="py-10 text-center text-sm text-ink-3">نتیجه‌ای پیدا نشد</li>}
          {results.map((item, i) => (
            <li key={item.href} role="option" aria-selected={i === index}>
              <button
                type="button"
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(item)}
                className={cn("w-full flex items-center gap-3 px-3 h-12 rounded-xl text-start transition-colors", i === index ? "bg-primary-soft text-primary" : "text-body hover:bg-fill")}
              >
                <item.icon className="w-[18px] h-[18px] shrink-0" />
                <span className="flex-1 min-w-0 truncate text-sm font-semibold">{item.label}</span>
                <span className="text-[11px] text-ink-3 hidden sm:inline">{item.group}</span>
                {i === index && <CornerDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="hidden sm:flex items-center gap-4 px-4 h-10 border-t border-line text-[11px] text-ink-3">
          <span>↑↓ جابه‌جایی</span><span>Enter باز کردن</span><span className="ms-auto font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
