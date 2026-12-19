"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Clock, Globe, LogIn, Mail, MonitorPlay, Phone, Radio, Send } from "lucide-react";
import { ParamisMark } from "@/components/ParamisLogo";
import { formatJalaliDate, formatNumber } from "@/lib/format";

interface PortalData {
  tenant: {
    name: string;
    slug: string;
    description: string;
    logoUrl: string | null;
    brandColor: string;
    branding: {
      tagline: string; welcomeMessage: string; website: string; supportEmail: string; supportPhone: string;
      secondaryColor: string; coverImageUrl: string; showPoweredBy: boolean; embedButtonText: string;
      instagram: string; telegram: string;
    };
  };
  sessions: Array<{
    title: string; classTitle: string; instructorName: string | null; scheduledStartAt: string;
    durationMinutes: number; status: string; publicCode: string;
  }>;
}

export function useTenantPortal(slug: string) {
  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/v1/public/tenant/${slug}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d);
      })
      .catch((e) => setError(e instanceof Error && e.message ? e.message : "صفحه پیدا نشد."));
  }, [slug]);
  return { data, error };
}

function Logo({ data, size = 44 }: { data: PortalData; size?: number }) {
  return data.tenant.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={data.tenant.logoUrl} alt={data.tenant.name} style={{ width: size, height: size }} className="rounded-xl object-cover bg-surface" />
  ) : (
    <ParamisMark size={size} accent={data.tenant.brandColor} />
  );
}

export function SessionList({ data, target }: { data: PortalData; target?: "_blank" | "_top" }) {
  const accent = data.tenant.brandColor;
  if (data.sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-2">
        فعلاً کلاس عمومی زمان‌بندی‌شده‌ای وجود ندارد.
      </div>
    );
  }
  return (
    <ul className="grid gap-2.5">
      {data.sessions.map((s) => {
        const live = s.status === "live";
        return (
          <li key={s.publicCode} className="rounded-2xl border border-line bg-surface p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {live && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-danger rounded-full px-2 py-0.5">
                    <Radio className="w-3 h-3 animate-pulse" /> زنده
                  </span>
                )}
                <p className="text-sm font-extrabold text-ink truncate">{s.title}</p>
              </div>
              <p className="text-xs text-ink-2 mt-0.5 truncate">{s.classTitle}{s.instructorName ? ` · ${s.instructorName}` : ""}</p>
              <p className="text-[11px] text-ink-3 mt-1 flex flex-wrap gap-x-3">
                <span className="inline-flex items-center gap-1"><CalendarClock className="w-3 h-3" />{formatJalaliDate(s.scheduledStartAt, { withTime: true })}</span>
                <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{formatNumber(s.durationMinutes)} دقیقه</span>
              </p>
            </div>
            <a
              href={`/join/${s.publicCode}`}
              target={target}
              className="h-10 px-4 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 hover:opacity-90"
              style={{ backgroundColor: accent }}
            >
              <MonitorPlay className="w-4 h-4" /> {live ? "ورود به کلاس" : "ثبت حضور"}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Full-page public portal: /o/<slug> */
export function TenantPortalPage({ data }: { data: PortalData }) {
  const { tenant } = data;
  const b = tenant.branding;
  const accent = tenant.brandColor;
  const second = b.secondaryColor || "#0B1221";
  return (
    <main className="min-h-dvh bg-bg">
      <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, ${accent}, ${second} 140%)` }}>
        {b.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.coverImageUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        )}
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <Logo data={data} />
              <div className="min-w-0">
                <p className="font-extrabold text-lg truncate">{tenant.name}</p>
                {b.tagline && <p className="text-xs text-white/80 truncate">{b.tagline}</p>}
              </div>
            </div>
            <Link href="/login" className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 ring-1 ring-white/25 text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur">
              <LogIn className="w-4 h-4" /> ورود دانشجویان
            </Link>
          </div>
          <h1 className="mt-10 text-2xl sm:text-4xl font-black leading-[1.4] max-w-2xl">{b.welcomeMessage || `به کلاس‌های آنلاین ${tenant.name} خوش آمدید`}</h1>
          {tenant.description && <p className="mt-3 text-white/80 leading-8 max-w-2xl">{tenant.description}</p>}
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 -mt-8 relative">
        <div className="surface-card p-4 sm:p-6">
          <h2 className="text-base font-extrabold text-ink mb-4">کلاس‌های پیش‌رو</h2>
          <SessionList data={data} />
        </div>

        {(b.website || b.supportEmail || b.supportPhone || b.telegram || b.instagram) && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {b.supportPhone && <Contact icon={Phone} label="تلفن پشتیبانی" value={b.supportPhone} href={`tel:${b.supportPhone}`} />}
            {b.supportEmail && <Contact icon={Mail} label="ایمیل" value={b.supportEmail} href={`mailto:${b.supportEmail}`} />}
            {b.website && <Contact icon={Globe} label="وب‌سایت" value={b.website.replace(/^https?:\/\//, "")} href={b.website} />}
            {b.telegram && <Contact icon={Send} label="تلگرام" value={`@${b.telegram.replace(/^@/, "")}`} href={`https://t.me/${b.telegram.replace(/^@/, "")}`} />}
            {b.instagram && <Contact icon={Globe} label="اینستاگرام" value={`@${b.instagram.replace(/^@/, "")}`} href={`https://instagram.com/${b.instagram.replace(/^@/, "")}`} />}
          </div>
        )}
        {b.showPoweredBy && <p className="py-8 text-center text-[11px] text-ink-3">با قدرت پارامیس · lms.paramistech.ir</p>}
      </section>
    </main>
  );
}

function Contact({ icon: Icon, label, value, href }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="surface-card p-3.5 flex items-center gap-3 hover:border-primary/40 transition">
      <span className="w-9 h-9 rounded-xl bg-primary-soft grid place-items-center shrink-0"><Icon className="w-4 h-4 text-primary" /></span>
      <span className="min-w-0">
        <span className="block text-[11px] text-ink-3">{label}</span>
        <span className="block text-sm font-bold text-ink truncate" dir="ltr">{value}</span>
      </span>
    </a>
  );
}

/** Compact widget for iframes: /embed/<slug> */
export function TenantEmbedWidget({ data }: { data: PortalData }) {
  return (
    <div className="p-3 sm:p-4 bg-bg min-h-dvh">
      <div className="flex items-center gap-2.5 mb-3">
        <Logo data={data} size={34} />
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-ink truncate">{data.tenant.name}</p>
          <p className="text-[11px] text-ink-3">کلاس‌های آنلاین پیش‌رو</p>
        </div>
      </div>
      <SessionList data={data} target="_blank" />
      {data.tenant.branding.showPoweredBy && (
        <a href="https://lms.paramistech.ir" target="_blank" rel="noreferrer" className="block mt-3 text-center text-[10px] text-ink-3">با قدرت پارامیس</a>
      )}
    </div>
  );
}
