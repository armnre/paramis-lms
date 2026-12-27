"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, BarChart3, BellRing, BookOpen, CalendarClock, Check, ClipboardCheck, FileText,
  GraduationCap, Hand, Menu, MessageSquare, Mic, MonitorPlay, ShieldCheck, Smartphone, Sparkles,
  UserCheck, Users, Video, X,
  Building2, Presentation, CheckCircle2,
} from "lucide-react";
import { ParamisLogo } from "./ParamisLogo";
import { ThemeToggle } from "./ThemeToggle";
import { formatNumber, formatToman } from "@/lib/format";

interface PublicPlan {
  id: string; code: string; nameFa: string; subtitleFa: string; priceMonthlyToman: number;
  priceYearlyToman: number; isPopular: boolean; featuresJson: string[];
}

const NAV = [
  { href: "#features", label: "امکانات" },
  { href: "#classroom", label: "کلاس آنلاین" },
  { href: "#roles", label: "برای چه کسانی" },
  { href: "#pricing", label: "تعرفه‌ها" },
  { href: "#faq", label: "سؤالات متداول" },
];

export function LandingClient() {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  useEffect(() => {
    fetch("/api/v1/public/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.plans && setPlans(d.plans))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Header />
      <Hero />
      <TrustStrip />
      <Features />
      <Classroom />
      <Roles />
      <Pricing plans={plans} />
      <Faq />
      <FinalCta />
      <Footer />
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-xl border-b border-line">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" aria-label="پارامیس"><ParamisLogo size={32} /></Link>
        <nav className="hidden lg:flex items-center gap-1 text-[14px] text-ink-2">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="px-3 py-2 rounded-lg hover:text-ink hover:bg-fill transition">{n.label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="hidden sm:inline-flex h-9 items-center px-3.5 rounded-lg text-sm font-medium text-ink hover:bg-fill transition">ورود</Link>
          <Link href="/register" className="inline-flex h-9 items-center gap-1.5 px-4 rounded-lg text-sm font-semibold bg-primary text-white hover:bg-primary-hover shadow-sm transition">
            شروع رایگان <ArrowLeft className="w-4 h-4" />
          </Link>
          <button onClick={() => setOpen(!open)} className="lg:hidden w-9 h-9 grid place-items-center rounded-lg hover:bg-fill" aria-label="منو">
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden border-t border-line bg-surface px-4 py-3 grid gap-1">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="px-3 py-2.5 rounded-lg text-sm text-ink hover:bg-fill">{n.label}</a>
          ))}
          <Link href="/login" className="px-3 py-2.5 rounded-lg text-sm font-semibold text-primary hover:bg-fill">ورود به حساب</Link>
        </div>
      )}
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 [background-image:radial-gradient(circle_at_80%_0%,rgba(47,91,234,0.10),transparent_45%),linear-gradient(to_bottom,transparent,var(--color-bg))]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 lg:pt-24 lg:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
        <div className="animate-[fadeUp_.6s_ease-out_both]">
          <span className="inline-flex items-center gap-2 h-7 px-3 rounded-full border border-line bg-surface text-xs font-medium text-ink-2">
            <span className="w-1.5 h-1.5 rounded-full bg-success" /> کلاس آنلاین فارسی با BigBlueButton
          </span>
          <h1 className="mt-6 text-[2.1rem] leading-[1.35] sm:text-5xl sm:leading-[1.3] font-extrabold tracking-tight">
            آموزش آنلاین،
            <br />
            <span className="text-primary">ساده، منظم و بی‌دردسر</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-ink-2 leading-8 max-w-xl">
            پارامیس همه‌چیز آموزشگاه شما را یک‌جا جمع می‌کند: کلاس زنده، دوره‌ها، تکلیف، آزمون و حضور و غیاب خودکار. استاد تدریس می‌کند، پارامیس بقیه را مدیریت می‌کند.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Link href="/register" className="inline-flex h-12 items-center justify-center gap-2 px-6 rounded-xl bg-primary text-white font-semibold shadow-[0_8px_24px_-8px_rgba(47,91,234,0.6)] hover:bg-primary-hover transition">
              ساخت آموزشگاه در ۲ دقیقه <ArrowLeft className="w-4 h-4" />
            </Link>
            <a href="#classroom" className="inline-flex h-12 items-center justify-center gap-2 px-6 rounded-xl border border-line bg-surface font-semibold text-ink hover:bg-fill transition">
              <MonitorPlay className="w-4 h-4" /> کلاس آنلاین چطور کار می‌کند؟
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
            {["بدون نصب نرم‌افزار", "کاملاً فارسی و راست‌چین", "روی موبایل هم عالی"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-success" />{t}</li>
            ))}
          </ul>
        </div>

        <div className="relative animate-[fadeUp_.8s_.1s_ease-out_both]">
          <div className="relative rounded-[1.75rem] overflow-hidden border border-line bg-surface shadow-[0_30px_80px_-30px_rgba(20,20,40,0.35)]">
            <img src="/images/hero-student.jpg" alt="دانشجو در حال شرکت در کلاس آنلاین پارامیس" className="w-full aspect-[4/3] object-cover" />
          </div>
          <div className="absolute -bottom-5 right-4 sm:-right-6 w-56 rounded-2xl border border-line bg-surface/95 backdrop-blur p-3.5 shadow-[var(--shadow-lg)]">
            <div className="flex items-center gap-2 text-xs font-semibold"><span className="w-2 h-2 rounded-full bg-danger animate-pulse" />کلاس زنده · ریاضی ۲</div>
            <div className="mt-2 flex -space-x-2 space-x-reverse">
              {["bg-primary", "bg-secondary", "bg-warning", "bg-accent"].map((c, i) => (
                <span key={i} className={`w-7 h-7 rounded-full ring-2 ring-surface ${c}`} />
              ))}
              <span className="w-7 h-7 rounded-full ring-2 ring-surface bg-fill text-[10px] grid place-items-center text-ink-2">+۲۴</span>
            </div>
          </div>
          <div className="absolute -top-4 left-2 sm:-left-6 rounded-2xl border border-line bg-surface/95 backdrop-blur px-3.5 py-3 shadow-[var(--shadow-lg)]">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-success-soft grid place-items-center"><UserCheck className="w-4 h-4 text-success-deep" /></span>
              <div>
                <p className="text-[11px] text-ink-3">حضور ثبت شد</p>
                <p className="text-sm font-bold">۹۶٪ حاضر</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  const items = [
    { v: "۱۰۰٪", l: "فارسی و راست‌چین" },
    { v: "۰", l: "نصب نرم‌افزار" },
    { v: "خودکار", l: "حضور و غیاب" },
    { v: "۲۴/۷", l: "دسترسی به کلاس و محتوا" },
  ];
  return (
    <section className="border-y border-line bg-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
        {items.map((i) => (
          <div key={i.l} className="text-center">
            <p className="text-2xl font-extrabold tracking-tight">{i.v}</p>
            <p className="mt-1 text-sm text-ink-2">{i.l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SectionHead({ eyebrow, title, desc }: { eyebrow: string; title: string; desc: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.35]">{title}</h2>
      <p className="mt-3 text-ink-2 leading-8">{desc}</p>
    </div>
  );
}

const FEATURES = [
  { icon: Video, t: "کلاس زنده با یک کلیک", d: "صدا، تصویر، اشتراک صفحه، تخته و چت؛ مستقیم داخل سایت و بدون نصب." },
  { icon: UserCheck, t: "حضور و غیاب خودکار", d: "ورود و خروج هر نفر ثبت می‌شود؛ حاضر، تأخیر و غایب بدون دخالت استاد." },
  { icon: BarChart3, t: "نمره مشارکت", d: "صحبت، چت، دست‌بالا و نظرسنجی هر دانشجو به یک نمره ۰ تا ۱۰۰ تبدیل می‌شود." },
  { icon: ClipboardCheck, t: "تکلیف و آزمون", d: "آزمون تستی و تشریحی با زمان‌بندی، تصحیح خودکار و بازخورد." },
  { icon: FileText, t: "جزوه و محتوای دوره", d: "فایل‌ها، ویدیوها و محتوای هر جلسه مرتب در کنار هر دوره." },
  { icon: BellRing, t: "یادآور و اعلان", d: "قبل از شروع کلاس و نزدیک مهلت تکلیف، همه باخبر می‌شوند." },
];

function Features() {
  return (
    <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
      <SectionHead eyebrow="امکانات" title="هر چیزی که یک آموزشگاه آنلاین لازم دارد" desc="به‌جای چند ابزار پراکنده، یک پنل مرتب که همه — مدیر، استاد و دانشجو — راحت با آن کار می‌کنند." />
      <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-px rounded-2xl overflow-hidden border border-line bg-line">
        {FEATURES.map((f) => (
          <div key={f.t} className="bg-surface p-6 sm:p-7 hover:bg-surface-2 transition group">
            <span className="w-10 h-10 rounded-xl bg-primary-soft grid place-items-center group-hover:scale-105 transition"><f.icon className="w-5 h-5 text-primary" /></span>
            <h3 className="mt-4 font-bold text-[17px]">{f.t}</h3>
            <p className="mt-2 text-sm text-ink-2 leading-7">{f.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Classroom() {
  const stats = [
    { icon: Mic, l: "زمان صحبت", v: "۱۲ دقیقه" },
    { icon: MessageSquare, l: "پیام در چت", v: "۸ پیام" },
    { icon: Hand, l: "دست‌بالا", v: "۳ بار" },
  ];
  return (
    <section id="classroom" className="bg-dark text-white dark:bg-[#0E1A33] dark:border-y dark:border-line">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <p className="text-sm font-semibold text-accent">کلاس آنلاین اختصاصی</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.35]">کلاس که تمام شد، گزارشش آماده است</h2>
          <p className="mt-4 text-white/70 leading-8">
            کلاس‌ها روی BigBlueButton اختصاصی پارامیس برگزار می‌شوند؛ فارسی، با برند شما و بهینه برای اینترنت موبایل. بعد از پایان هر جلسه، حضور و میزان مشارکت هر دانشجو خودکار در پرونده‌اش ثبت می‌شود.
          </p>
          <ul className="mt-8 grid gap-3">
            {["ورود امن با لینک یک‌بارمصرف", "کلاس زنده با تصویر و صدای روان", "صفحه کلاس سبک برای موبایل و اینترنت ضعیف"].map((t) => (
              <li key={t} className="flex items-center gap-3 text-white/85"><span className="w-6 h-6 rounded-full bg-white/10 grid place-items-center"><Check className="w-3.5 h-3.5" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/50">گزارش مشارکت · جلسه ۷</p>
              <p className="mt-1 font-bold">سارا احمدی</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-success/20 text-success">حاضر · به‌موقع</span>
          </div>
          <div className="mt-6">
            <div className="flex items-end justify-between">
              <span className="text-sm text-white/60">نمره مشارکت</span>
              <span className="text-4xl font-extrabold">۸۷</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full w-[87%] rounded-full bg-gradient-to-l from-primary to-accent" /></div>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.l} className="rounded-2xl bg-white/[0.05] p-3.5">
                <s.icon className="w-4 h-4 text-white/60" />
                <p className="mt-2 text-sm font-bold">{s.v}</p>
                <p className="text-[11px] text-white/50">{s.l}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.05] p-3.5 text-sm">
            <span className="text-white/60">مدت حضور</span>
            <span className="font-bold">۸۴ از ۹۰ دقیقه</span>
          </div>
        </div>
      </div>
    </section>
  );
}

const ROLES = [
  {
    icon: Building2, t: "مدیر آموزشگاه", tag: "پنل مدیریت",
    d: "ثبت‌نام و تعریف دانشجو، ساخت دوره خصوصی یا کلاس با لینک مهمان، گزارش حضور و مصرف — مناسب آموزشگاه‌ها و مؤسسات ایرانی.",
    points: ["تعریف دانشجو و استاد در چند ثانیه", "لینک ورود برای سایت خودتان", "گزارش حضور قابل دریافت با اکسل"],
    img: "/images/roles/manager.jpg",
  },
  {
    icon: Presentation, t: "استاد", tag: "پنل تدریس",
    d: "شروع کلاس با یک دکمه، تخته سفید، اشتراک صفحه، تکلیف و آزمون — بدون نصب هیچ برنامه‌ای.",
    points: ["تقویم شمسی جلسات", "کلاس آنلاین پایدار", "تصحیح تکالیف و نمره‌دهی"],
    img: "/images/roles/teacher.jpg",
  },
  {
    icon: BookOpen, t: "دانشجو", tag: "پنل یادگیری",
    d: "کلاس امروز، کارهای مانده و نمره‌ها در اولین نگاه؛ روی موبایل مثل یک اپ نصب می‌شود.",
    points: ["ورود به کلاس با یک لمس", "پیگیری کلاس‌ها و تکالیف", "یادآور مهلت تکالیف"],
    img: "/images/roles/student.jpg",
  },
];

function Roles() {
  return (
    <section id="roles" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
      <SectionHead eyebrow="برای همه" title="برای هر نقش، یک پنل اختصاصی" desc="هر کس فقط چیزی را می‌بیند که به کارش می‌آید. طراحی‌شده برای آموزش در ایران: تقویم شمسی، فارسی کامل و کار روی اینترنت ضعیف." />
      <div className="mt-12 grid md:grid-cols-3 gap-5">
        {ROLES.map((r) => (
          <article key={r.t} className="group rounded-3xl border border-line bg-surface overflow-hidden hover:shadow-[var(--shadow-lg)] hover:-translate-y-1 transition duration-300 flex flex-col">
            <div className="relative aspect-[4/3] overflow-hidden">
              <img src={r.img} alt={r.t} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.04] transition duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
              <span className="absolute bottom-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 text-[#0B1221] text-[11px] font-bold px-2.5 py-1 backdrop-blur">
                <r.icon className="w-3.5 h-3.5" /> {r.tag}
              </span>
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <h3 className="font-extrabold text-lg text-ink">{r.t}</h3>
              <p className="mt-2 text-sm text-ink-2 leading-7">{r.d}</p>
              <ul className="mt-4 space-y-2 text-[13px] text-ink">
                {r.points.map((x) => (
                  <li key={x} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success shrink-0" />{x}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
      <div className="mt-5 grid sm:grid-cols-3 gap-5">
        {[
          { icon: Smartphone, t: "نصب روی گوشی", d: "پارامیس مثل یک اپ روی صفحه اصلی گوشی نصب می‌شود." },
          { icon: CalendarClock, t: "تقویم شمسی", d: "همه تاریخ‌ها و ساعت‌ها به شمسی و وقت تهران." },
          { icon: Users, t: "چند آموزشگاه، یک حساب", d: "استادها با یک حساب در چند آموزشگاه تدریس می‌کنند." },
        ].map((x) => (
          <div key={x.t} className="flex gap-3 rounded-2xl border border-line bg-surface p-5">
            <x.icon className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div><p className="font-semibold text-sm text-ink">{x.t}</p><p className="mt-1 text-sm text-ink-2 leading-6">{x.d}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Pricing({ plans }: { plans: PublicPlan[] }) {
  const [yearly, setYearly] = useState(true);
  return (
    <section id="pricing" className="border-t border-line bg-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <SectionHead eyebrow="تعرفه‌ها" title="متناسب با اندازه آموزشگاه شما" desc="با پلن شروع کنید و هر زمان خواستید ارتقا دهید." />
          <div className="inline-flex self-start md:self-auto p-1 rounded-xl bg-fill text-sm">
            <button onClick={() => setYearly(false)} className={`px-4 h-9 rounded-lg transition ${!yearly ? "bg-surface shadow-sm font-semibold" : "text-ink-2"}`}>ماهانه</button>
            <button onClick={() => setYearly(true)} className={`px-4 h-9 rounded-lg transition ${yearly ? "bg-surface shadow-sm font-semibold" : "text-ink-2"}`}>سالانه <span className="text-success text-xs">۲ ماه رایگان</span></button>
          </div>
        </div>
        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {plans.length === 0
            ? [0, 1, 2].map((i) => <div key={i} className="h-[420px] rounded-2xl border border-line bg-fill animate-pulse" />)
            : plans.map((p) => (
                <div key={p.id} className={`relative rounded-2xl p-6 sm:p-7 flex flex-col ${p.isPopular ? "bg-dark text-white shadow-[var(--shadow-xl)] ring-1 ring-primary/50 dark:bg-[#0A1A3A]" : "border border-line bg-bg"}`}>
                  {p.isPopular && <span className="absolute -top-3 right-6 h-6 px-3 rounded-full bg-primary text-white text-xs font-semibold grid place-items-center">محبوب‌ترین</span>}
                  <h3 className="font-bold text-lg">{p.nameFa.replace(/\s*\(.*\)/, "")}</h3>
                  <p className={`mt-1 text-sm ${p.isPopular ? "text-white/60" : "text-ink-2"}`}>{p.subtitleFa}</p>
                  <p className="mt-6 text-3xl font-extrabold tracking-tight">
                    {formatToman(yearly ? Math.round(p.priceYearlyToman / 12) : p.priceMonthlyToman)}
                    <span className={`text-sm font-normal ${p.isPopular ? "text-white/60" : "text-ink-2"}`}> / ماه</span>
                  </p>
                  <ul className="mt-6 grid gap-3 text-sm flex-1">
                    {p.featuresJson.map((f) => (
                      <li key={f} className="flex gap-2.5"><Check className={`w-4 h-4 mt-1 shrink-0 ${p.isPopular ? "text-accent" : "text-success"}`} /><span className="leading-7">{f}</span></li>
                    ))}
                  </ul>
                  <Link href={`/register?plan=${p.code}`} className={`mt-8 h-11 rounded-xl grid place-items-center font-semibold transition ${p.isPopular ? "bg-primary text-white hover:bg-primary-hover" : "bg-fill-strong text-ink hover:bg-primary hover:text-white"}`}>
                    شروع با این پلن
                  </Link>
                </div>
              ))}
        </div>
        <p className="mt-6 text-sm text-ink-3 text-center">قیمت‌ها به تومان است. {formatNumber(14)} روز ضمانت بازگشت وجه.</p>
      </div>
    </section>
  );
}

const FAQ = [
  { q: "برای شرکت در کلاس باید نرم‌افزاری نصب کنم؟", a: "خیر. کلاس داخل مرورگر باز می‌شود؛ روی کامپیوتر و موبایل. فقط اجازه دسترسی به میکروفون و دوربین را بدهید." },
  { q: "حضور و غیاب چطور ثبت می‌شود؟", a: "از لحظه ورود تا خروج هر دانشجو ثبت می‌شود و بعد از پایان کلاس، وضعیت حاضر، تأخیر یا غایب و درصد حضور خودکار محاسبه می‌شود." },
  { q: "نمره مشارکت چیست؟", a: "عددی از ۰ تا ۱۰۰ که از حضور، زمان صحبت، پیام‌های چت، دست‌بالا و شرکت در نظرسنجی‌ها ساخته می‌شود تا استاد سریع ببیند چه کسی فعال بوده." },
  { q: "اطلاعات آموزشگاه ما از بقیه جداست؟", a: "بله. داده‌های هر آموزشگاه کاملاً جدا نگهداری می‌شود و هیچ آموزشگاه دیگری به آن دسترسی ندارد." },
  { q: "روی اینترنت ضعیف هم کار می‌کند؟", a: "کلاس با کیفیت تصویر سبک و حالت فقط‌شنیدنی شروع می‌شود تا روی اینترنت موبایل هم روان باشد." },
];

function Faq() {
  return (
    <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
      <div className="text-center"><SectionHeadCentered /></div>
      <div className="mt-10 divide-y divide-line rounded-2xl border border-line bg-surface">
        {FAQ.map((f) => (
          <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex items-center justify-between gap-4 cursor-pointer font-semibold">
              {f.q}
              <span className="w-6 h-6 rounded-full bg-fill grid place-items-center text-ink-2 group-open:rotate-45 transition shrink-0">+</span>
            </summary>
            <p className="mt-3 text-sm text-ink-2 leading-7">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function SectionHeadCentered() {
  return (
    <>
      <p className="text-sm font-semibold text-primary">سؤالات متداول</p>
      <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">سؤالی دارید؟</h2>
    </>
  );
}

function FinalCta() {
  return (
    <section className="px-4 sm:px-6 pb-20">
      <div className="max-w-6xl mx-auto rounded-3xl bg-primary text-white px-6 py-14 sm:px-14 sm:py-16 relative overflow-hidden">
        <div aria-hidden className="absolute -left-20 -top-20 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.35]">اولین کلاس آنلاین‌تان را همین امروز برگزار کنید</h2>
            <p className="mt-3 text-white/80">ثبت‌نام آموزشگاه کمتر از دو دقیقه طول می‌کشد.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link href="/register" className="h-12 px-6 rounded-xl bg-surface text-ink font-semibold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition"><Sparkles className="w-4 h-4" />ساخت آموزشگاه</Link>
            <Link href="/login" className="h-12 px-6 rounded-xl border border-white/30 font-semibold inline-flex items-center justify-center hover:bg-white/10 transition">ورود به حساب</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row gap-6 md:items-center md:justify-between">
        <div>
          <ParamisLogo size={28} />
          <p className="mt-3 text-sm text-ink-2">پلتفرم آموزش آنلاین پارامیس · lms.paramistech.ir</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
          <a href="#features" className="hover:text-ink">امکانات</a>
          <a href="#pricing" className="hover:text-ink">تعرفه‌ها</a>
          <Link href="/status" className="hover:text-ink">وضعیت سرویس</Link>
          <Link href="/login" className="hover:text-ink">ورود</Link>
        </nav>
        <p className="text-xs text-ink-3">© {formatNumber(1405)} پارامیس تک</p>
      </div>
    </footer>
  );
}
