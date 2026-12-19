"use client";

import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

function greetingFor(hour: number) {
  if (hour < 5) return "شب بخیر";
  if (hour < 12) return "صبح بخیر";
  if (hour < 17) return "ظهر بخیر";
  return "عصر بخیر";
}

/** Personal, time-aware welcome banner shown above every role dashboard. */
export function GreetingHero({ name, tenantName }: { name: string; tenantName?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setNow(new Date()), 0);
    return () => clearTimeout(t);
  }, []);
  const first = name.split(" ")[0] || name;
  const date = now
    ? new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now)
    : "";

  return (
    <section className="animate-rise relative overflow-hidden rounded-3xl mb-7 p-6 sm:p-8 text-white hero-mesh shadow-[var(--shadow-lg)]">
      <div className="absolute inset-0 grid-dots opacity-40 [mask-image:linear-gradient(to_left,black,transparent_70%)]" aria-hidden="true" />
      <div className="absolute -bottom-24 end-10 w-72 h-72 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[12px] text-white/80 min-h-[18px]">{date}</p>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-1.5">
            {now ? greetingFor(now.getHours()) : "سلام"}، {first} 👋
          </h2>
          {tenantName && <p className="text-sm text-white/85 mt-1 truncate">در فضای آموزشی «{tenantName}»</p>}
        </div>
        <div className="hidden sm:flex items-center gap-2 text-[12px] bg-white/10 ring-1 ring-white/20 rounded-full px-3.5 h-9 backdrop-blur">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          برای جست‌وجوی سریع <kbd className="font-mono bg-white/20 rounded px-1.5">Ctrl K</kbd> را بزنید
        </div>
      </div>
    </section>
  );
}
