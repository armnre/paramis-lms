"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn, toFaDigits } from "@/lib/format";

/* ---------- Jalali <-> Gregorian (jalaali-js algorithm) ---------- */
const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
const div = (a: number, b: number) => ~~(a / b);
const mod = (a: number, b: number) => a - ~~(a / b) * b;

function jalCal(jy: number) {
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;
  for (let i = 1; i < bl; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
export function toJalali(d: Date) {
  return d2j(g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()));
}
export function fromJalali(jy: number, jm: number, jd: number) {
  const g = d2g(j2d(jy, jm, jd));
  return new Date(g.gy, g.gm - 1, g.gd);
}
function monthLength(jy: number, jm: number) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const WEEK = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Parse "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" (local time). */
export function parseLocal(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
}
export function toLocalString(d: Date, withTime: boolean) {
  const base = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return withTime ? `${base}T${pad(d.getHours())}:${pad(d.getMinutes())}` : base;
}

export function formatJalaliLocal(v: string, withTime = true) {
  const d = parseLocal(v);
  if (!d) return "";
  const j = toJalali(d);
  const date = `${WEEKDAY_FULL[(d.getDay() + 1) % 7]} ${toFaDigits(j.jd)} ${MONTHS[j.jm - 1]} ${toFaDigits(j.jy)}`;
  return withTime ? `${date} · ساعت ${toFaDigits(`${pad(d.getHours())}:${pad(d.getMinutes())}`)}` : date;
}
const WEEKDAY_FULL = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

/**
 * Persian (Jalali) date & time picker. The value stays in the same format as
 * a native `datetime-local` / `date` input, so it is a drop-in replacement.
 */
export function JalaliDateTimePicker({
  value,
  onChange,
  withTime = true,
  id,
  placeholder = "انتخاب تاریخ",
  minuteStep = 5,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  withTime?: boolean;
  id?: string;
  placeholder?: string;
  minuteStep?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseLocal(value);
  const initial = toJalali(selected ?? new Date());
  const [view, setView] = useState({ jy: initial.jy, jm: initial.jm });
  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties | null>(null);

  // The calendar floats in a portal with fixed positioning, so it is never cut
  // off by a dialog's scroll area. On phones it opens as a bottom sheet.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const btn = rootRef.current?.getBoundingClientRect();
      if (!btn) return;
      const vw = window.innerWidth, vh = window.innerHeight;
      if (vw < 640) { setPos({ left: 8, right: 8, bottom: 8 }); return; }
      const w = 320, h = popRef.current?.offsetHeight ?? (withTime ? 440 : 380);
      let left = btn.right - w; // RTL: align to the field's right edge
      left = Math.max(8, Math.min(left, vw - w - 8));
      const below = vh - btn.bottom - 8;
      const top = below >= h || btn.top < h ? Math.min(btn.bottom + 8, vh - h - 8) : btn.top - h - 8;
      setPos({ left, top: Math.max(8, top), width: w });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, withTime]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const days = useMemo(() => {
    const first = fromJalali(view.jy, view.jm, 1);
    const offset = (first.getDay() + 1) % 7; // Saturday = 0
    const len = monthLength(view.jy, view.jm);
    return { offset, len };
  }, [view]);

  const today = toJalali(new Date());
  const sel = selected ? toJalali(selected) : null;
  const hours = selected?.getHours() ?? 9;
  const minutes = selected?.getMinutes() ?? 0;

  const commit = (date: Date, h = hours, m = minutes) => {
    const d = new Date(date);
    d.setHours(h, m, 0, 0);
    onChange(toLocalString(d, withTime));
  };
  const pickDay = (jd: number) => {
    commit(fromJalali(view.jy, view.jm, jd));
    if (!withTime) setOpen(false);
  };
  const shiftMonth = (delta: number) =>
    setView((v) => {
      let jm = v.jm + delta;
      let jy = v.jy;
      if (jm < 1) { jm = 12; jy -= 1; }
      if (jm > 12) { jm = 1; jy += 1; }
      return { jy, jm };
    });
  const quick = (addDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + addDays);
    const j = toJalali(d);
    setView({ jy: j.jy, jm: j.jm });
    commit(d);
  };

  const minuteOptions = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep);
  if (!minuteOptions.includes(minutes)) minuteOptions.push(minutes);
  minuteOptions.sort((a, b) => a - b);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "w-full h-11 flex items-center gap-2.5 px-3.5 rounded-xl border bg-surface text-sm text-start transition",
          open ? "border-primary ring-4 ring-primary/15" : "border-line hover:border-line-strong"
        )}
      >
        <CalendarDays className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
        <span className={cn("truncate flex-1", selected ? "text-ink font-medium" : "text-ink-3")}>
          {selected ? formatJalaliLocal(value, withTime) : placeholder}
        </span>
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <>
        <div className="fixed inset-0 z-[94] bg-dark/40 sm:hidden" aria-hidden="true" onClick={() => setOpen(false)} />
        <div
          ref={popRef}
          role="dialog"
          aria-label="انتخاب تاریخ شمسی"
          dir="rtl"
          style={{ position: "fixed", ...(pos ?? { visibility: "hidden" }) }}
          className="z-[95] bg-surface border border-line rounded-2xl shadow-[var(--shadow-xl)] p-3 sm:p-3.5 anim-scale font-sans text-ink pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3.5"
        >
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => shiftMonth(-1)} className="w-8 h-8 grid place-items-center rounded-lg hover:bg-fill text-ink-2" aria-label="ماه قبل">
              <ChevronRight className="w-4 h-4" />
            </button>
            <p className="text-sm font-extrabold text-ink">
              {MONTHS[view.jm - 1]} {toFaDigits(view.jy)}
            </p>
            <button type="button" onClick={() => shiftMonth(1)} className="w-8 h-8 grid place-items-center rounded-lg hover:bg-fill text-ink-2" aria-label="ماه بعد">
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-ink-3 mb-1">
            {WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: days.offset }).map((_, i) => <span key={`e${i}`} />)}
            {Array.from({ length: days.len }, (_, i) => i + 1).map((jd) => {
              const isSel = sel && sel.jy === view.jy && sel.jm === view.jm && sel.jd === jd;
              const isToday = today.jy === view.jy && today.jm === view.jm && today.jd === jd;
              const isFriday = (days.offset + jd - 1) % 7 === 6;
              return (
                <button
                  key={jd}
                  type="button"
                  onClick={() => pickDay(jd)}
                  className={cn(
                    "h-9 rounded-lg text-[13px] tabular-nums transition",
                    isSel ? "bg-primary text-white font-bold shadow-sm" : "hover:bg-fill",
                    !isSel && isToday && "ring-1 ring-primary text-primary font-bold",
                    !isSel && isFriday && "text-danger"
                  )}
                >
                  {toFaDigits(jd)}
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5 mt-3">
            {[{ l: "امروز", d: 0 }, { l: "فردا", d: 1 }, { l: "هفته بعد", d: 7 }].map((q) => (
              <button key={q.l} type="button" onClick={() => quick(q.d)} className="flex-1 h-8 rounded-lg bg-fill hover:bg-fill-hover text-[11px] font-bold text-ink-2">
                {q.l}
              </button>
            ))}
          </div>

          {withTime && (
            <div className="mt-3 pt-3 border-t border-divider flex items-center gap-2" dir="ltr">
              <Clock className="w-4 h-4 text-ink-3" aria-hidden="true" />
              <select
                aria-label="ساعت"
                value={hours}
                onChange={(e) => commit(selected ?? new Date(), +e.target.value, minutes)}
                className="flex-1 h-10 rounded-lg border border-line bg-surface text-sm text-center tabular-nums"
              >
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{toFaDigits(pad(h))}</option>)}
              </select>
              <span className="font-bold text-ink-3">:</span>
              <select
                aria-label="دقیقه"
                value={minutes}
                onChange={(e) => commit(selected ?? new Date(), hours, +e.target.value)}
                className="flex-1 h-10 rounded-lg border border-line bg-surface text-sm text-center tabular-nums"
              >
                {minuteOptions.map((m) => <option key={m} value={m}>{toFaDigits(pad(m))}</option>)}
              </select>
              <button type="button" onClick={() => setOpen(false)} className="h-10 px-4 rounded-lg bg-primary text-white text-xs font-bold">
                تأیید
              </button>
            </div>
          )}
        </div>
        </>,
        document.body
      )}
    </div>
  );
}
