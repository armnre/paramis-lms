"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen, Building2, Check, Code2, Copy, ExternalLink, Globe, Palette, Save, Shield, SlidersHorizontal,
} from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { Button, PageHeader, ToastBanner } from "@/components/ui";
import { ParamisMark } from "@/components/ParamisLogo";
import { cn, formatJalaliDate } from "@/lib/format";
import type { TenantBranding } from "@/db/schema";

const COLORS = ["#2F5BEA", "#0D9488", "#D97706", "#0EA5E9", "#7C3AED", "#E11D48", "#059669", "#0F172A"];
const TABS = [
  { id: "general", label: "اطلاعات سازمان", icon: Building2 },
  { id: "brand", label: "برندینگ", icon: Palette },
  { id: "embed", label: "لینک و جاسازی در سایت", icon: Code2 },
  { id: "policy", label: "سیاست‌های آموزشی", icon: SlidersHorizontal },
  { id: "logs", label: "لاگ امنیتی", icon: Shield },
] as const;
type TabId = (typeof TABS)[number]["id"];

interface AuditItem { id: string; actorName: string; action: string; resourceType: string; ipAddress: string; createdAt: string }

const inputCls =
  "w-full h-11 px-3.5 rounded-xl border border-line bg-surface text-sm text-ink placeholder:text-ink-3 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 transition";

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-ink-2 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-3 mt-1 leading-5">{hint}</span>}
    </label>
  );
}

function Toggle({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="w-full flex items-center justify-between gap-4 p-3.5 rounded-xl border border-line hover:bg-fill text-start transition" aria-pressed={checked}>
      <span>
        <span className="block text-sm font-bold text-ink">{label}</span>
        {desc && <span className="block text-[11px] text-ink-2 mt-0.5 leading-5">{desc}</span>}
      </span>
      <span className={cn("w-11 h-6 rounded-full p-0.5 transition shrink-0", checked ? "bg-primary" : "bg-fill-strong")}>
        <span className={cn("block w-5 h-5 rounded-full bg-white shadow transition-transform", checked ? "-translate-x-5" : "translate-x-0")} />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  const { me, refreshMe } = useWorkspace();
  const t = me?.activeTenant;
  const [tab, setTab] = useState<TabId>("general");
  const [form, setForm] = useState({
    name: "", description: "", brandColor: "#2F5BEA", logoUrl: "", customDomain: "", timezone: "Asia/Tehran",
    minAtt: 75, lateMin: 10, allowResubmit: true, defaultRec: true, waitingRoomDefault: false, allowStudentDownload: true,
  });
  const [brand, setBrand] = useState<TenantBranding>({});
  const [logs, setLogs] = useState<AuditItem[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const initFor = useRef<string | null>(null);

  // Load the form once per organization — later refreshes never overwrite what you're typing.
  useEffect(() => {
    if (!t || initFor.current === t.id) return;
    initFor.current = t.id;
    const timer = setTimeout(() => {
      setForm({
        name: t.name, description: t.description, brandColor: t.brandColor, logoUrl: t.logoUrl ?? "",
        customDomain: t.customDomain ?? "", timezone: t.timezone,
        minAtt: t.policiesJson?.minAttendancePercent ?? 75, lateMin: t.policiesJson?.lateThresholdMinutes ?? 10,
        allowResubmit: t.policiesJson?.allowAssignmentResubmission ?? true, defaultRec: t.policiesJson?.defaultRecordingEnabled ?? true,
        waitingRoomDefault: t.policiesJson?.waitingRoomDefault ?? false, allowStudentDownload: t.policiesJson?.allowStudentDownload ?? true,
      });
      setBrand({ publicPortalEnabled: true, showUpcomingSessions: true, showPoweredBy: true, embedButtonStyle: "solid", ...(t.brandingJson ?? {}) });
    }, 0);
    return () => clearTimeout(timer);
  }, [t]);

  useEffect(() => {
    if (tab !== "logs" || logs) return;
    fetch("/api/v1/audit-logs", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((d) => setLogs(d.logs ?? []))
      .catch(() => setLogs([]));
  }, [tab, logs]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setB = <K extends keyof TenantBranding>(k: K, v: TenantBranding[K]) => setBrand((b) => ({ ...b, [k]: v }));

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/v1/tenants/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          brandColor: form.brandColor,
          logoUrl: form.logoUrl.trim() || null,
          customDomain: form.customDomain.trim() || null,
          timezone: form.timezone,
          policiesJson: {
            minAttendancePercent: Number(form.minAtt),
            lateThresholdMinutes: Number(form.lateMin),
            allowAssignmentResubmission: form.allowResubmit,
            defaultRecordingEnabled: form.defaultRec,
            waitingRoomDefault: form.waitingRoomDefault,
            allowStudentDownload: form.allowStudentDownload,
          },
          brandingJson: {
            ...brand,
            allowedEmbedOrigins: (brand.allowedEmbedOrigins ?? []).filter(Boolean),
          },
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "ذخیره تنظیمات ممکن نشد.", type: "error" });
        return;
      }
      setToast({ msg: "تغییرات ذخیره شد و همین حالا روی پنل و صفحه عمومی اعمال شد.", type: "success" });
      await refreshMe();
    } catch {
      setToast({ msg: "اتصال به سرور برقرار نشد؛ دوباره تلاش کنید.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="مدیریت سازمان"
        title="تنظیمات و برندینگ"
        subtitle="هویت آموزشگاه، ظاهر صفحه عمومی، لینک‌های قابل قرار دادن در سایت خودتان و قوانین آموزشی."
        actions={<Button variant="primary" icon={Save} loading={saving} onClick={() => save()}>ذخیره تغییرات</Button>}
      />
      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      <div className="grid lg:grid-cols-[230px_1fr] gap-5 items-start">
        <nav className="flex lg:flex-col gap-1 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 lg:sticky lg:top-24 pb-1" aria-label="بخش‌های تنظیمات">
          {TABS.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setTab(x.id)}
              className={cn(
                "shrink-0 inline-flex items-center gap-2 h-10 px-3.5 rounded-xl text-[13px] font-bold transition whitespace-nowrap",
                tab === x.id ? "bg-primary text-white shadow-sm" : "text-ink-2 hover:bg-fill"
              )}
            >
              <x.icon className="w-4 h-4" /> {x.label}
            </button>
          ))}
        </nav>

        <form onSubmit={save} className="min-w-0 space-y-5">
          {tab === "general" && (
            <section className="surface-card p-4 sm:p-6 space-y-4 anim-fade">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <F label="نام آموزشگاه"><input required value={form.name} onChange={(e) => set("name", e.target.value)} className={inputCls} /></F>
                <F label="آدرس اختصاصی (ثابت)"><input disabled dir="ltr" value={`${t?.slug ?? ""}.lms.paramistech.ir`} className={cn(inputCls, "bg-fill text-ink-3 font-mono")} /></F>
              </div>
              <F label="معرفی کوتاه" hint="در صفحه عمومی آموزشگاه نمایش داده می‌شود.">
                <textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} className={cn(inputCls, "h-auto py-2.5 leading-7")} />
              </F>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <F label={`دامنه اختصاصی ${t?.plan?.customDomain ? "" : "(ویژه پلن سازمانی)"}`} hint="مثلاً learn.yoursite.ir — رکورد CNAME را به lms.paramistech.ir بدهید.">
                  <input dir="ltr" disabled={!t?.plan?.customDomain} value={form.customDomain} onChange={(e) => set("customDomain", e.target.value)} placeholder="learn.yoursite.ir" className={cn(inputCls, "font-mono")} />
                </F>
                <F label="منطقه زمانی">
                  <select value={form.timezone} onChange={(e) => set("timezone", e.target.value)} className={inputCls}>
                    <option value="Asia/Tehran">ایران (تهران)</option>
                    <option value="Asia/Dubai">دبی</option>
                    <option value="Europe/Istanbul">استانبول</option>
                    <option value="Europe/Berlin">برلین</option>
                    <option value="UTC">UTC</option>
                  </select>
                </F>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <F label="تلفن پشتیبانی"><input dir="ltr" value={brand.supportPhone ?? ""} onChange={(e) => setB("supportPhone", e.target.value)} placeholder="021-12345678" className={inputCls} /></F>
                <F label="ایمیل پشتیبانی"><input dir="ltr" type="email" value={brand.supportEmail ?? ""} onChange={(e) => setB("supportEmail", e.target.value)} placeholder="support@yoursite.ir" className={inputCls} /></F>
                <F label="وب‌سایت"><input dir="ltr" value={brand.website ?? ""} onChange={(e) => setB("website", e.target.value)} placeholder="https://yoursite.ir" className={inputCls} /></F>
                <F label="کانال تلگرام"><input dir="ltr" value={brand.telegram ?? ""} onChange={(e) => setB("telegram", e.target.value)} placeholder="@channel" className={inputCls} /></F>
                <F label="اینستاگرام"><input dir="ltr" value={brand.instagram ?? ""} onChange={(e) => setB("instagram", e.target.value)} placeholder="@page" className={inputCls} /></F>
              </div>
            </section>
          )}

          {tab === "brand" && (
            <div className="grid xl:grid-cols-[1fr_320px] gap-5 anim-fade">
              <section className="surface-card p-4 sm:p-6 space-y-5 min-w-0">
                {!t?.plan?.customBranding && (
                  <p className="text-xs p-3 rounded-xl bg-warning-soft text-warning-deep leading-6">برخی امکانات برندینگ (حذف «با قدرت پارامیس») در پلن‌های بالاتر فعال است؛ باقی تنظیمات برای همه پلن‌ها در دسترس است.</p>
                )}
                <F label="رنگ اصلی برند">
                  <div className="flex flex-wrap items-center gap-2">
                    {COLORS.map((hex) => (
                      <button key={hex} type="button" onClick={() => set("brandColor", hex)} className="w-9 h-9 rounded-xl grid place-items-center text-white shadow-sm" style={{ backgroundColor: hex, outline: form.brandColor === hex ? `2px solid ${hex}` : "none", outlineOffset: 2 }} aria-label={hex}>
                        {form.brandColor === hex && <Check className="w-4 h-4" />}
                      </button>
                    ))}
                    <label className="h-9 px-2 rounded-xl border border-line inline-flex items-center gap-2 text-xs text-ink-2 cursor-pointer">
                      <input type="color" value={form.brandColor} onChange={(e) => set("brandColor", e.target.value.toUpperCase())} className="w-6 h-6 rounded border-0 bg-transparent p-0" />
                      <span dir="ltr" className="font-mono">{form.brandColor}</span>
                    </label>
                  </div>
                </F>
                <F label="رنگ دوم (گرادیان سربرگ)">
                  <label className="h-11 px-3 rounded-xl border border-line inline-flex items-center gap-2 text-xs text-ink-2 cursor-pointer">
                    <input type="color" value={brand.secondaryColor || "#0B1221"} onChange={(e) => setB("secondaryColor", e.target.value.toUpperCase())} className="w-6 h-6 rounded border-0 bg-transparent p-0" />
                    <span dir="ltr" className="font-mono">{brand.secondaryColor || "#0B1221"}</span>
                  </label>
                </F>
                <F label="آدرس تصویر لوگو" hint="لینک مستقیم یک تصویر مربعی (PNG یا SVG). خالی بماند، نشان پارامیس با رنگ شما نمایش داده می‌شود.">
                  <input dir="ltr" value={form.logoUrl} onChange={(e) => set("logoUrl", e.target.value)} placeholder="https://yoursite.ir/logo.png" className={inputCls} />
                </F>
                <F label="آدرس تصویر کاور صفحه عمومی (اختیاری)">
                  <input dir="ltr" value={brand.coverImageUrl ?? ""} onChange={(e) => setB("coverImageUrl", e.target.value)} placeholder="https://yoursite.ir/cover.jpg" className={inputCls} />
                </F>
                <F label="شعار کوتاه"><input value={brand.tagline ?? ""} onChange={(e) => setB("tagline", e.target.value)} placeholder="مثلاً: آموزش زبان با استادان بین‌المللی" className={inputCls} /></F>
                <F label="پیام خوش‌آمد" hint="بالای صفحه عمومی و فرم ورود مهمان نمایش داده می‌شود.">
                  <textarea rows={3} value={brand.welcomeMessage ?? ""} onChange={(e) => setB("welcomeMessage", e.target.value)} className={cn(inputCls, "h-auto py-2.5 leading-7")} />
                </F>
                <Toggle checked={brand.showPoweredBy !== false} onChange={(v) => setB("showPoweredBy", v)} label="نمایش «با قدرت پارامیس»" desc="در پایین صفحه عمومی، ویجت و صفحه ورود مهمان." />
              </section>
              <BrandPreview name={form.name} color={form.brandColor} second={brand.secondaryColor} logo={form.logoUrl} tagline={brand.tagline} welcome={brand.welcomeMessage} />
            </div>
          )}

          {tab === "embed" && t && <EmbedTab slug={t.slug} brand={brand} setB={setB} color={form.brandColor} />}

          {tab === "policy" && (
            <section className="surface-card p-4 sm:p-6 space-y-4 anim-fade">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <F label="حداقل درصد حضور برای قبولی / گواهی"><input type="number" min={0} max={100} value={form.minAtt} onChange={(e) => set("minAtt", Number(e.target.value))} className={inputCls} /></F>
                <F label="ورود بعد از چند دقیقه «تأخیر» حساب شود؟"><input type="number" min={0} max={60} value={form.lateMin} onChange={(e) => set("lateMin", Number(e.target.value))} className={inputCls} /></F>
              </div>
              <div className="grid gap-2.5">
                <Toggle checked={form.allowResubmit} onChange={(v) => set("allowResubmit", v)} label="ارسال دوباره تکلیف" desc="دانشجو تا قبل از مهلت می‌تواند پاسخش را عوض کند." />
                {me?.features?.recording === true && (
                  <Toggle checked={form.defaultRec} onChange={(v) => set("defaultRec", v)} label="ضبط خودکار جلسات جدید" />
                )}
                <Toggle checked={form.waitingRoomDefault} onChange={(v) => set("waitingRoomDefault", v)} label="اتاق انتظار به‌صورت پیش‌فرض" desc="استاد ورود هر نفر را تأیید می‌کند." />
                <Toggle checked={form.allowStudentDownload} onChange={(v) => set("allowStudentDownload", v)} label="دانلود جزوه‌ها توسط دانشجو" />
              </div>
            </section>
          )}

          {tab === "logs" && (
            <section className="surface-card overflow-hidden anim-fade">
              <div className="px-5 py-4 border-b border-line">
                <h3 className="text-sm font-extrabold text-ink">تاریخچه کارهای مهم در سازمان</h3>
                <p className="text-[11px] text-ink-3 mt-0.5">چه کسی، چه زمانی، چه تغییری داد.</p>
              </div>
              {logs === null ? (
                <div className="p-4 space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-10 rounded-lg" />)}</div>
              ) : logs.length === 0 ? (
                <p className="p-8 text-center text-sm text-ink-2">هنوز رویدادی ثبت نشده.</p>
              ) : (
                <ul className="divide-y divide-divider text-xs">
                  {logs.slice(0, 30).map((log) => (
                    <li key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <span className="min-w-0"><span className="font-bold text-ink">{log.actorName}</span><span className="mx-2 text-ink-3">·</span><code className="font-mono text-[11px] bg-fill px-2 py-0.5 rounded text-ink-2 break-all">{log.action}</code></span>
                      <span className="text-ink-3 shrink-0">{formatJalaliDate(log.createdAt, { withTime: true })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab !== "logs" && (
            <div className="flex justify-end sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-4 z-10">
              <Button type="submit" variant="primary" icon={Save} loading={saving} className="shadow-[var(--shadow-lg)] w-full sm:w-auto">
                {saving ? "در حال ذخیره…" : "ذخیره تغییرات"}
              </Button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

function BrandPreview({ name, color, second, logo, tagline, welcome }: { name: string; color: string; second?: string; logo: string; tagline?: string; welcome?: string }) {
  return (
    <aside className="surface-card overflow-hidden xl:sticky xl:top-24">
      <p className="px-4 py-2.5 text-[11px] font-bold text-ink-3 border-b border-divider">پیش‌نمایش زنده صفحه عمومی</p>
      <div className="p-4 text-white" style={{ background: `linear-gradient(135deg, ${color}, ${second || "#0B1221"} 140%)` }}>
        <div className="flex items-center gap-2">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="w-8 h-8 rounded-lg object-cover bg-white" />
          ) : (
            <ParamisMark size={32} accent={color} />
          )}
          <div className="min-w-0">
            <p className="text-sm font-extrabold truncate">{name || "نام آموزشگاه"}</p>
            {tagline && <p className="text-[10px] text-white/80 truncate">{tagline}</p>}
          </div>
        </div>
        <p className="mt-5 text-base font-black leading-7">{welcome || `به کلاس‌های آنلاین ${name || "ما"} خوش آمدید`}</p>
      </div>
      <div className="p-4 space-y-2">
        <div className="rounded-xl border border-line p-3">
          <p className="text-xs font-bold text-ink">جلسه نمونه</p>
          <p className="text-[10px] text-ink-3 mt-0.5">۲۹ آذر · ساعت ۱۸:۰۰</p>
          <span className="mt-2 inline-flex h-8 px-3 rounded-lg text-white text-[11px] font-bold items-center" style={{ backgroundColor: color }}>ورود به کلاس</span>
        </div>
      </div>
    </aside>
  );
}

function CopyBlock({ label, value, code = false }: { label: string; value: string; code?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-bold text-ink-2">{label}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(value).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-bold text-primary hover:bg-primary-soft"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "کپی شد" : "کپی"}
        </button>
      </div>
      {code ? (
        <pre dir="ltr" className="text-[11px] leading-5 font-mono bg-dark text-white/90 rounded-xl p-3 overflow-x-auto whitespace-pre">{value}</pre>
      ) : (
        <input readOnly dir="ltr" value={value} onFocus={(e) => e.currentTarget.select()} className={cn(inputCls, "font-mono text-xs")} />
      )}
    </div>
  );
}

function EmbedTab({ slug, brand, setB, color }: { slug: string; brand: TenantBranding; setB: <K extends keyof TenantBranding>(k: K, v: TenantBranding[K]) => void; color: string }) {
  const [origin, setOrigin] = useState("https://lms.paramistech.ir");
  useEffect(() => {
    const id = setTimeout(() => setOrigin(window.location.origin), 0);
    return () => clearTimeout(id);
  }, []);
  const portal = `${origin}/o/${slug}`;
  const login = `${origin}/login`;
  const text = brand.embedButtonText || "ورود به کلاس‌های آنلاین";
  const style = brand.embedButtonStyle ?? "solid";
  const btnCss =
    style === "outline"
      ? `border:2px solid ${color};color:${color};background:transparent;border-radius:12px`
      : style === "pill"
        ? `background:${color};color:#fff;border-radius:999px`
        : `background:${color};color:#fff;border-radius:12px`;
  const buttonHtml = `<a href="${portal}" target="_blank" rel="noopener"
   style="display:inline-block;padding:12px 22px;font:700 15px Vazirmatn,Tahoma,sans-serif;text-decoration:none;${btnCss}">
  ${text}
</a>`;
  const iframeHtml = `<iframe src="${origin}/embed/${slug}" title="کلاس‌های آنلاین"
  style="width:100%;max-width:560px;height:460px;border:0;border-radius:16px"
  loading="lazy" allow="clipboard-write"></iframe>`;

  return (
    <div className="space-y-5 anim-fade">
      <section className="surface-card p-4 sm:p-6 space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-1.5"><Globe className="w-4 h-4 text-primary" /> صفحه عمومی آموزشگاه</h3>
            <p className="text-[11px] text-ink-2 mt-0.5 leading-5">صفحه‌ای با برند شما که کلاس‌های عمومی پیش‌رو و دکمه ورود دانشجویان را نشان می‌دهد.</p>
          </div>
          <a href={portal} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-line text-xs font-bold text-ink-2 hover:text-primary">
            <ExternalLink className="w-3.5 h-3.5" /> مشاهده
          </a>
        </div>
        <Toggle checked={brand.publicPortalEnabled !== false} onChange={(v) => setB("publicPortalEnabled", v)} label="صفحه عمومی فعال باشد" />
        <Toggle checked={brand.showUpcomingSessions !== false} onChange={(v) => setB("showUpcomingSessions", v)} label="نمایش کلاس‌های عمومی پیش‌رو" desc="فقط جلساتی که «ورود مهمان» دارند نمایش داده می‌شوند؛ کلاس‌های خصوصی هرگز." />
        <CopyBlock label="لینک صفحه عمومی" value={portal} />
        <CopyBlock label="لینک مستقیم ورود دانشجویان" value={login} />
      </section>

      <section className="surface-card p-4 sm:p-6 space-y-4">
        <h3 className="text-sm font-extrabold text-ink">دکمه ورود برای سایت شما</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <F label="متن دکمه"><input value={brand.embedButtonText ?? ""} onChange={(e) => setB("embedButtonText", e.target.value)} placeholder="ورود به کلاس‌های آنلاین" className={inputCls} /></F>
          <F label="ظاهر دکمه">
            <div className="flex gap-1.5">
              {(["solid", "outline", "pill"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setB("embedButtonStyle", s)} className={cn("flex-1 h-11 rounded-xl text-xs font-bold border transition", style === s ? "border-primary bg-primary-soft text-primary" : "border-line text-ink-2 hover:bg-fill")}>
                  {s === "solid" ? "توپر" : s === "outline" ? "خطی" : "گرد"}
                </button>
              ))}
            </div>
          </F>
        </div>
        <div className="rounded-xl border border-dashed border-line p-5 grid place-items-center bg-surface-2">
          <span dangerouslySetInnerHTML={{ __html: buttonHtml.replace(/target="_blank"/, 'target="_blank" onclick="return false"') }} />
        </div>
        <CopyBlock label="کد HTML دکمه (در هر جای سایت قرار دهید)" value={buttonHtml} code />
      </section>

      <section className="surface-card p-4 sm:p-6 space-y-3">
        <h3 className="text-sm font-extrabold text-ink">ویجت کلاس‌ها (iframe)</h3>
        <p className="text-[11px] text-ink-2 leading-5">فهرست زنده کلاس‌های عمومی شما داخل صفحه سایت‌تان؛ با شروع هر کلاس، دکمه «ورود» خودکار فعال می‌شود.</p>
        <CopyBlock label="کد ویجت" value={iframeHtml} code />
      </section>

      <Link href="/help/embed" target="_blank" className="surface-card p-4 flex items-center gap-3 hover:border-primary/40 transition">
        <span className="w-10 h-10 rounded-xl bg-primary-soft grid place-items-center shrink-0"><BookOpen className="w-5 h-5 text-primary" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-extrabold text-ink">راهنمای کامل اتصال به سایت</span>
          <span className="block text-[11px] text-ink-2">وردپرس، سایت‌سازها، لینک کلاس مهمان، دامنه اختصاصی و سؤالات رایج</span>
        </span>
      </Link>
    </div>
  );
}
