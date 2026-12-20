"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, Server, ShieldCheck, ShieldAlert, Users, Video } from "lucide-react";
import { formatNumber } from "@/lib/format";

type Health = {
  mode: "external_bbb" | "paramis_smart_room";
  reachable: boolean;
  secretValid: boolean;
  version?: string;
  activeMeetings: number;
  participants: number;
  latencyMs?: number;
  error?: string;
};

/** Live BigBlueButton server status for platform admins. */
export function BbbHealthCard() {
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/platform/bbb-health", { cache: "no-store" });
      if (res.ok) setHealth(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    const i = setInterval(() => void load(), 30_000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [load]);

  const healthy = health?.mode === "external_bbb" && health.reachable && health.secretValid;
  const stats = [
    { icon: Video, label: "کلاس‌های در حال برگزاری", value: formatNumber(health?.activeMeetings ?? 0) },
    { icon: Users, label: "کاربران آنلاین", value: formatNumber(health?.participants ?? 0) },
    { icon: Activity, label: "تأخیر پاسخ سرور", value: health?.latencyMs != null ? `${formatNumber(health.latencyMs)} ms` : "—" },
    { icon: Server, label: "نسخه API", value: health?.version ?? "—" },
  ];

  return (
    <section className="surface-card bg-surface border border-line p-5 sm:p-6" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${healthy ? "bg-success-soft text-success" : "bg-warning-soft text-warning-deep"}`}>
            {healthy ? <ShieldCheck className="w-5 h-5" aria-hidden="true" /> : <ShieldAlert className="w-5 h-5" aria-hidden="true" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-ink">سرور کلاس آنلاین (BigBlueButton)</h2>
            <p className="text-xs text-ink-2 mt-0.5">
              {loading && !health
                ? "در حال بررسی…"
                : health?.mode !== "external_bbb"
                ? "سرور واقعی تنظیم نشده — اتاق هوشمند داخلی فعال است."
                : healthy
                ? "متصل و سالم · کلید امنیتی معتبر است"
                : !health.reachable
                ? "سرور در دسترس نیست — آدرس و فایروال را بررسی کنید."
                : "کلید امنیتی (Shared Secret) نامعتبر است."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-bold text-primary bg-primary-soft hover:bg-primary-soft transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          بررسی مجدد
        </button>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-fill p-3.5 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink-2">
              <s.icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{s.label}</span>
            </div>
            <p className="text-base font-extrabold text-ink mt-1.5 tabular-nums ltr-num">{s.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
