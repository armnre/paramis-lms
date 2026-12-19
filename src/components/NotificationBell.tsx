"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell, BellOff, BookOpen, CalendarClock, CheckCheck, ClipboardCheck, Film, Megaphone, Settings2, X,
} from "lucide-react";
import { cn, formatNumber } from "@/lib/format";

interface NotifItem {
  id: string;
  title: string;
  body: string;
  category: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

const CATEGORY: Record<string, { icon: React.ComponentType<{ className?: string }>; cls: string; label: string }> = {
  session: { icon: CalendarClock, cls: "bg-primary-soft text-primary", label: "کلاس" },
  assignment: { icon: ClipboardCheck, cls: "bg-warning-soft text-warning-deep", label: "تکلیف" },
  grade: { icon: BookOpen, cls: "bg-success-soft text-success-deep", label: "نمره" },
  recording: { icon: Film, cls: "bg-accent-soft text-primary", label: "ضبط" },
  announcement: { icon: Megaphone, cls: "bg-danger-soft text-danger-deep", label: "اطلاعیه" },
  system: { icon: Settings2, cls: "bg-fill text-ink-2", label: "سیستم" },
};

function timeAgo(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "همین حالا";
  if (diff < 3600) return `${formatNumber(Math.floor(diff / 60))} دقیقه پیش`;
  if (diff < 86400) return `${formatNumber(Math.floor(diff / 3600))} ساعت پیش`;
  return `${formatNumber(Math.floor(diff / 86400))} روز پیش`;
}

/** Header bell with a live dropdown (desktop) / bottom sheet (mobile). */
export function NotificationBell({ unread: unreadProp, onChanged }: { unread: number; onChanged: () => void }) {
  const [polled, setPolled] = useState<number | null>(null);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotifItem[] | null>(null);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [error, setError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/notifications", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const d = await res.json();
      setItems(d.notifications ?? []);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  // Refresh the unread badge every minute while the tab is visible. This only
  // touches the bell itself, so forms elsewhere on the page are never reset.
  useEffect(() => {
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/v1/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const d = await res.json();
        const list: NotifItem[] = d.notifications ?? [];
        setItems(list);
        setPolled(list.filter((n) => !n.isRead).length);
      } catch {
        /* offline — keep the last count */
      }
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => void load(), 0);
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, load]);

  const markRead = async (id?: string) => {
    setItems((prev) => prev?.map((n) => (!id || n.id === id ? { ...n, isRead: true } : n)) ?? prev);
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : {}),
    }).catch(() => {});
    onChanged();
  };

  const openItem = (n: NotifItem) => {
    if (!n.isRead) void markRead(n.id);
    setOpen(false);
    router.push(n.linkUrl || "/app/notifications");
  };

  const unread = items ? items.filter((n) => !n.isRead).length : polled ?? unreadProp;
  const shown = (items ?? []).filter((n) => tab === "all" || !n.isRead).slice(0, 20);

  return (
    <div ref={rootRef} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`اعلان‌ها${unread > 0 ? ` (${formatNumber(unread)} خوانده‌نشده)` : ""}`}
        className={cn(
          "relative w-10 h-10 inline-flex items-center justify-center rounded-lg text-ink-2 hover:bg-fill hover:text-ink transition-colors",
          open && "bg-fill text-ink"
        )}
      >
        <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute top-1.5 end-1.5 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-surface">
            {unread > 9 ? "۹+" : formatNumber(unread)}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="sm:hidden fixed inset-0 z-[60] bg-dark/50 anim-fade" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label="اعلان‌ها"
            className={cn(
              "z-[61] bg-surface border border-line shadow-[var(--shadow-xl)] flex flex-col overflow-hidden",
              "fixed inset-x-0 bottom-0 max-h-[80dvh] rounded-t-3xl pb-[env(safe-area-inset-bottom)] anim-slide-up",
              "sm:absolute sm:inset-auto sm:top-full sm:mt-2 sm:end-0 sm:w-[380px] sm:max-h-[520px] sm:rounded-2xl sm:pb-0"
            )}
          >
            <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-divider">
              <div>
                <p className="text-sm font-extrabold text-ink">اعلان‌ها</p>
                <p className="text-[11px] text-ink-3">{unread > 0 ? `${formatNumber(unread)} مورد خوانده‌نشده` : "همه را خوانده‌اید"}</p>
              </div>
              <div className="flex items-center gap-1">
                {unread > 0 && (
                  <button onClick={() => markRead()} className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-bold text-primary hover:bg-primary-soft">
                    <CheckCheck className="w-3.5 h-3.5" /> خواندن همه
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="w-8 h-8 grid place-items-center rounded-lg text-ink-3 hover:bg-fill sm:hidden" aria-label="بستن">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex gap-1 px-4 py-2 border-b border-divider">
              {(["all", "unread"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn("h-8 px-3 rounded-full text-xs font-bold transition", tab === t ? "bg-primary text-white" : "text-ink-2 hover:bg-fill")}
                >
                  {t === "all" ? "همه" : "خوانده‌نشده"}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain">
              {items === null && !error && (
                <div className="p-4 space-y-3">
                  {[0, 1, 2].map((i) => <div key={i} className="skeleton h-14 rounded-xl" />)}
                </div>
              )}
              {error && (
                <div className="p-8 text-center text-sm text-ink-2">
                  بارگذاری اعلان‌ها ممکن نشد.
                  <button onClick={() => void load()} className="block mx-auto mt-3 text-primary font-bold text-xs">تلاش دوباره</button>
                </div>
              )}
              {items && shown.length === 0 && (
                <div className="p-10 text-center">
                  <span className="mx-auto w-12 h-12 rounded-2xl bg-fill grid place-items-center"><BellOff className="w-5 h-5 text-ink-3" /></span>
                  <p className="mt-3 text-sm font-bold text-ink">اعلانی نیست</p>
                  <p className="text-xs text-ink-3 mt-1">پیام‌های جدید کلاس‌ها و تکالیف اینجا نشان داده می‌شوند.</p>
                </div>
              )}
              {shown.map((n) => {
                const c = CATEGORY[n.category] ?? CATEGORY.system;
                const Icon = c.icon;
                return (
                  <button
                    key={n.id}
                    onClick={() => openItem(n)}
                    className={cn("w-full text-start flex gap-3 px-4 py-3 border-b border-divider hover:bg-fill transition", !n.isRead && "bg-primary-soft/40")}
                  >
                    <span className={cn("w-9 h-9 rounded-xl grid place-items-center shrink-0", c.cls)}><Icon className="w-4 h-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-[13px] font-bold text-ink truncate">{n.title}</span>
                        {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                      </span>
                      <span className="block text-xs text-ink-2 leading-5 line-clamp-2 mt-0.5">{n.body}</span>
                      <span className="block text-[10px] text-ink-3 mt-1">{c.label} · {timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <Link
              href="/app/notifications"
              onClick={() => setOpen(false)}
              className="block text-center py-3 text-xs font-bold text-primary hover:bg-fill border-t border-divider"
            >
              مشاهده همه اعلان‌ها و اطلاعیه‌ها
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
