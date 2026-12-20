"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, CalendarClock, Clock, Loader2, Lock, MonitorPlay, Radio, User } from "lucide-react";
import { ParamisMark } from "@/components/ParamisLogo";
import { formatJalaliDate, formatNumber } from "@/lib/format";

interface GuestField {
  key: string;
  label: string;
  type: "text" | "phone" | "email" | "number" | "select";
  required: boolean;
  options?: string[];
}
interface Info {
  title: string;
  description: string;
  classTitle: string;
  instructorName: string | null;
  scheduledStartAt: string;
  durationMinutes: number;
  status: string;
  guestFields: GuestField[];
  needsPasscode: boolean;
  tenant: { name: string; logoUrl: string | null; brandColor: string; welcomeMessage: string; showPoweredBy: boolean };
}

const inputCls =
  "w-full h-12 px-3.5 rounded-xl border border-line bg-surface text-ink placeholder:text-ink-3 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 transition";

export default function GuestJoinPage() {
  const { code } = useParams<{ code: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/public/join/${code}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setInfo(d);
      return d as Info;
    } catch (e) {
      setLoadError(e instanceof Error && e.message ? e.message : "این لینک معتبر نیست.");
      return null;
    }
  }, [code]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const join = useCallback(async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/public/join/${code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, answers, passcode }),
      });
      const d = await res.json();
      if (res.ok && d.joinUrl) {
        window.location.href = d.joinUrl;
        return;
      }
      if (res.status === 409 && d.status === "scheduled") {
        setWaiting(true);
        return;
      }
      setWaiting(false);
      setError(d.error ?? "ورود ممکن نشد.");
    } catch {
      setError("اتصال به اینترنت را بررسی کنید و دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  }, [code, fullName, answers, passcode]);

  // While waiting for the teacher, check every 10 seconds and enter automatically.
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(async () => {
      const d = await load();
      if (d?.status === "live") void join();
    }, 10_000);
    return () => clearInterval(id);
  }, [waiting, load, join]);

  const accent = info?.tenant.brandColor || "#2F5BEA";

  if (loadError) {
    return (
      <Shell>
        <div className="surface-card p-8 text-center">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-danger-soft grid place-items-center"><AlertCircle className="w-6 h-6 text-danger" /></span>
          <h1 className="mt-4 text-lg font-extrabold text-ink">لینک کلاس معتبر نیست</h1>
          <p className="mt-2 text-sm text-ink-2 leading-7">{loadError} لطفاً لینک درست را از برگزارکننده بگیرید.</p>
        </div>
      </Shell>
    );
  }
  if (!info) {
    return (
      <Shell>
        <div className="surface-card p-4 sm:p-6 space-y-4">
          <div className="skeleton h-6 w-2/3 rounded-lg" />
          <div className="skeleton h-4 w-1/2 rounded-lg" />
          <div className="skeleton h-12 rounded-xl" />
          <div className="skeleton h-12 rounded-xl" />
        </div>
      </Shell>
    );
  }

  const ended = info.status === "ended" || info.status === "cancelled";

  return (
    <Shell accent={accent} tenantName={info.tenant.name} logoUrl={info.tenant.logoUrl} poweredBy={info.tenant.showPoweredBy}>
      <div className="surface-card overflow-hidden">
        <div className="p-5 sm:p-6 text-white relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${accent}, #0B1221 160%)` }}>
          <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
          <span className="relative inline-flex items-center gap-1.5 text-[11px] font-bold bg-white/15 rounded-full px-2.5 py-1">
            {info.status === "live" ? <><Radio className="w-3.5 h-3.5 animate-pulse" /> کلاس در حال برگزاری است</> : ended ? "کلاس پایان یافته" : <><CalendarClock className="w-3.5 h-3.5" /> به‌زودی</>}
          </span>
          <h1 className="relative mt-3 text-xl sm:text-2xl font-black leading-9">{info.title}</h1>
          <p className="relative text-sm text-white/80 mt-1">{info.classTitle}{info.instructorName ? ` · ${info.instructorName}` : ""}</p>
          <div className="relative mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/85">
            <span className="inline-flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5" />{formatJalaliDate(info.scheduledStartAt, { withTime: true })}</span>
            <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{formatNumber(info.durationMinutes)} دقیقه</span>
          </div>
        </div>

        {ended ? (
          <p className="p-6 text-sm text-ink-2 text-center">این کلاس به پایان رسیده است. برای جلسات بعدی با برگزارکننده در تماس باشید.</p>
        ) : waiting ? (
          <div className="p-8 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: accent }} />
            <p className="mt-4 font-extrabold text-ink">منتظر شروع کلاس توسط استاد…</p>
            <p className="mt-1.5 text-xs text-ink-2 leading-6">این صفحه را باز نگه دارید؛ به محض شروع کلاس، خودکار وارد می‌شوید.</p>
            <button onClick={() => setWaiting(false)} className="mt-5 text-xs font-bold text-ink-3 hover:text-ink">ویرایش اطلاعات</button>
          </div>
        ) : (
          <form
            className="p-5 sm:p-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void join();
            }}
          >
            {info.tenant.welcomeMessage && <p className="text-sm text-ink-2 leading-7 bg-fill rounded-xl p-3">{info.tenant.welcomeMessage}</p>}
            {info.description && <p className="text-sm text-ink-2 leading-7">{info.description}</p>}

            <div>
              <label htmlFor="g-name" className="block text-xs font-bold text-ink-2 mb-1.5">نام و نام خانوادگی <span className="text-danger">*</span></label>
              <div className="relative">
                <User className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input id="g-name" required minLength={3} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="مثلاً: سارا احمدی" className={`${inputCls} ps-10`} />
              </div>
            </div>

            {info.guestFields.map((f) => (
              <div key={f.key}>
                <label htmlFor={`g-${f.key}`} className="block text-xs font-bold text-ink-2 mb-1.5">
                  {f.label} {f.required && <span className="text-danger">*</span>}
                </label>
                {f.type === "select" ? (
                  <select id={`g-${f.key}`} required={f.required} value={answers[f.key] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [f.key]: e.target.value }))} className={inputCls}>
                    <option value="">انتخاب کنید</option>
                    {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input
                    id={`g-${f.key}`}
                    required={f.required}
                    type={f.type === "email" ? "email" : f.type === "phone" ? "tel" : "text"}
                    inputMode={f.type === "phone" || f.type === "number" ? "numeric" : undefined}
                    dir={f.type === "email" || f.type === "phone" || f.type === "number" ? "ltr" : undefined}
                    value={answers[f.key] ?? ""}
                    onChange={(e) => setAnswers((a) => ({ ...a, [f.key]: e.target.value }))}
                    className={inputCls}
                  />
                )}
              </div>
            ))}

            {info.needsPasscode && (
              <div>
                <label htmlFor="g-pass" className="block text-xs font-bold text-ink-2 mb-1.5">رمز ورود کلاس <span className="text-danger">*</span></label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5" />
                  <input id="g-pass" required dir="ltr" value={passcode} onChange={(e) => setPasscode(e.target.value)} className={`${inputCls} ps-10`} />
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-danger-soft text-danger-deep text-sm anim-fade">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="leading-6">{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl text-white font-bold inline-flex items-center justify-center gap-2 shadow-md transition hover:opacity-95 disabled:opacity-70"
              style={{ backgroundColor: accent }}
            >
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> در حال آماده‌سازی ورود…</> : <><MonitorPlay className="w-4 h-4" /> ورود به کلاس</>}
            </button>
            <p className="text-[11px] text-ink-3 text-center leading-5">کلاس در مرورگر باز می‌شود و نصب برنامه لازم نیست. اجازه دسترسی به میکروفون را بدهید.</p>
          </form>
        )}
      </div>
    </Shell>
  );
}

function Shell({
  children,
  accent = "#2F5BEA",
  tenantName,
  logoUrl,
  poweredBy = true,
}: {
  children: React.ReactNode;
  accent?: string;
  tenantName?: string;
  logoUrl?: string | null;
  poweredBy?: boolean;
}) {
  return (
    <main className="min-h-dvh bg-bg px-4 py-8 sm:py-14">
      <div className="max-w-md mx-auto">
        <div className="flex items-center justify-center gap-2.5 mb-6">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="w-10 h-10 rounded-xl object-cover" />
          ) : (
            <ParamisMark size={40} accent={accent} />
          )}
          <span className="text-base font-extrabold text-ink">{tenantName ?? "کلاس آنلاین"}</span>
        </div>
        {children}
        {poweredBy && <p className="mt-6 text-center text-[11px] text-ink-3">با قدرت پارامیس · lms.paramistech.ir</p>}
      </div>
    </main>
  );
}
