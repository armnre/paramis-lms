"use client";

import React from "react";
import { Clock } from "lucide-react";
import { cn, toFaDigits } from "@/lib/format";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Time of day picker ("HH:mm"). Uses native selects for the hour and minute,
 * which work reliably on every phone and desktop, plus quick presets.
 */
export function TimePicker({
  value,
  onChange,
  id,
  minuteStep = 5,
  presets = ["08:00", "10:00", "14:00", "16:00", "18:00", "20:00"],
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  minuteStep?: number;
  presets?: string[];
  className?: string;
}) {
  const [h, m] = (/^\d{2}:\d{2}$/.test(value) ? value : "09:00").split(":").map(Number);
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep);
  if (!minutes.includes(m)) minutes.push(m);
  minutes.sort((a, b) => a - b);
  const set = (nh: number, nm: number) => onChange(`${pad(nh)}:${pad(nm)}`);

  const selectCls =
    "appearance-none h-11 w-full rounded-xl border border-line bg-surface text-center text-[15px] font-bold tabular-nums text-ink " +
    "focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 cursor-pointer";

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center gap-2" dir="ltr">
        <div className="grid place-items-center w-11 h-11 shrink-0 rounded-xl bg-primary-soft text-primary">
          <Clock className="w-[18px] h-[18px]" aria-hidden="true" />
        </div>
        <label className="flex-1 min-w-0">
          <span className="sr-only">ساعت</span>
          <select id={id} value={h} onChange={(e) => set(+e.target.value, m)} className={selectCls}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>{toFaDigits(pad(i))}</option>
            ))}
          </select>
        </label>
        <span className="text-lg font-black text-ink-3">:</span>
        <label className="flex-1 min-w-0">
          <span className="sr-only">دقیقه</span>
          <select value={m} onChange={(e) => set(h, +e.target.value)} className={selectCls}>
            {minutes.map((i) => (
              <option key={i} value={i}>{toFaDigits(pad(i))}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={cn(
              "h-8 px-3 rounded-lg text-[12px] font-bold tabular-nums transition",
              value === p ? "bg-primary text-white" : "bg-fill text-ink-2 hover:bg-fill-hover"
            )}
          >
            {toFaDigits(p)}
          </button>
        ))}
      </div>
    </div>
  );
}
