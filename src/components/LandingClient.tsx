"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Database,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { ParamisLogo } from "./ParamisLogo";
import { formatNumber, formatToman } from "@/lib/format";

interface PublicPlan {
  id: string;
  code: string;
  nameFa: string;
  subtitleFa: string;
  descriptionFa: string;
  priceMonthlyToman: number;
  priceYearlyToman: number;
  maxUsers: number;
  maxClasses: number;
  maxConcurrentRooms: number;
  storageLimitGb: number;
  isPopular: boolean;
  featuresJson: string[];
}

interface PublicOverview {
  plans: PublicPlan[];
  stats: {
    tenantsCount: number;
    usersCount: number;
    coursesCount: number;
    activeLiveRooms: number;
    maxConcurrentRooms: number;
    maxParticipantsPerRoom: number;
    totalCurrentParticipants: number;
    totalTheoreticalCapacity: number;
    bbbNodeStatus: string;
    bbbNodeHost: string;
  };
  sampleTenants: Array<{
    id: string;
    slug: string;
    name: string;
    description: string;
    brandColor: string;
    status: string;
    customDomain: string | null;
  }>;
}

const WORKSPACE_TABS = [
  {
    id: "admin",
    title: "مدیر سازمان",
    badge: "Organization Admin",
    desc: "کنترل متمرکز کل آموزشگاه: مدیریت کاربران و نقش‌ها، برندینگ و رنگ اختصاصی، دوره‌ها، کلاس‌های اجرایی، اشتراک و مصرف منابع.",
    points: [
      "تفکیک کامل داده سازمان با PostgreSQL RLS",
      "سفارشی‌سازی رنگ، زیردامنه و سیاست‌های آموزشی",
      "ورود گروهی کاربران و خروجی اکسل حضور و غیاب",
      "مدیریت پلن اشتراک، فاکتورها و لاگ‌های امنیتی",
    ],
  },
  {
    id: "instructor",
    title: "استاد و مدرس",
    badge: "Instructor Workspace",
    desc: "ابزار حرفه‌ای تدریس با امکان عضویت هم‌زمان در چند سازمان، برگزاری کلاس زنده BigBlueButton، طراحی آزمون و تصحیح سریع تکالیف.",
    points: [
      "شروع جلسه زنده و ورود با نقش Moderator",
      "مدیریت ضبط‌ها، همگام‌سازی و انتشار جزوه‌ها",
      "تصحیح تکالیف، ثبت بازخورد و اصلاح حضور و غیاب",
      "ساخت آزمون چندنوعی و کمک از دستیار Paramis AI",
    ],
  },
  {
    id: "student",
    title: "دانشجو",
    badge: "Student Portal",
    desc: "تجربه آموزشی یکپارچه و آرام که در اولین نگاه به سه سؤال پاسخ می‌دهد: امروز چه کلاسی دارم؟ چه کاری باید انجام دهم؟ پیشرفتم چطور است؟",
    points: [
      "ورود هوشمند یک‌بارمصرف (Smart Join) به کلاس زنده",
      "دسترسی به جزوه‌ها و محتوا حتی در صورت قطع BBB",
      "مشاهده بازپخش ضبط‌ها، ارسال تکلیف و آزمون آنلاین",
      "کارنامه وزنی، درصد حضور و گواهینامه پایان دوره",
    ],
  },
  {
    id: "platform",
    title: "مدیر کل پلتفرم",
    badge: "Super Admin Control Plane",
    desc: "پنل کاملاً مستقل برای مالک پلتفرم SaaS جهت مدیریت همه سازمان‌های مشتری، کنترل ظرفیت مرکزی BBB، پلن‌ها و حسابرسی امنیتی.",
    points: [
      "نظارت لحظه‌ای بر ۳ اتاق هم‌زمان و ۱۵۰ شرکت‌کننده",
      "ثبت، فعال‌سازی و تعلیق سازمان‌ها بدون نشت داده",
      "ویرایش پویای سهمیه‌های سیستم Entitlements",
      "چک‌لیست زنده آمادگی انتشار و وضعیت RLS دیتابیس",
    ],
  },
];

const BBB_CAPABILITIES = [
  { icon: Lock, title: "Smart Join امن", desc: "ورود با توکن یک‌بارمصرف و امضای Checksum سمت سرور" },
  { icon: Radio, title: "Scheduler مرکزی", desc: "کنترل دقیق ۳ اتاق هم‌زمان (۵۰ نفر در هر اتاق) با قفل تراکنشی" },
  { icon: UserCheck, title: "حضور و غیاب خودکار", desc: "ثبت ورود/خروج، تأخیر، اتصال مجدد و محاسبه درصد حضور" },
  { icon: Video, title: "آرشیو ضبط هوشمند", desc: "چرخه کامل پردازش، همگام‌سازی و بازپخش اسلاید و صوت" },
  { icon: ShieldCheck, title: "Session Guard", desc: "بررسی عضویت سازمان، ثبت‌نام کلاس و سقف ظرفیت قبل از ورود" },
  { icon: Sparkles, title: "آماده برای Paramis AI", desc: "درگاه چندارائه‌دهنده‌ای برای تولید سؤال، خلاصه‌سازی و مسیر مطالعه" },
];

export function LandingClient() {
  const [data, setData] = useState<PublicOverview | null>(null);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
  const [activeTab, setActiveTab] = useState("admin");

  useEffect(() => {
    fetch("/api/v1/public/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, []);

  const stats = data?.stats;
  const selectedWorkspace = WORKSPACE_TABS.find((t) => t.id === activeTab) ?? WORKSPACE_TABS[0];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/">
            <ParamisLogo subtitle="lms.paramistech.ir" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition whitespace-nowrap">
              امکانات
            </a>
            <a href="#classroom" className="hover:text-indigo-600 transition whitespace-nowrap">
              کلاس آنلاین BBB
            </a>
            <a href="#tenants" className="hover:text-indigo-600 transition whitespace-nowrap">
              معماری چندسازمانی
            </a>
            <a href="#pricing" className="hover:text-indigo-600 transition whitespace-nowrap">
              پلن‌های اشتراک
            </a>
            <Link href="/status" className="hover:text-indigo-600 transition whitespace-nowrap">
              وضعیت سرویس
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition whitespace-nowrap"
            >
              ورود به سامانه
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm transition whitespace-nowrap"
            >
              ثبت‌نام سازمان
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Multi-Tenant SaaS · BigBlueButton · AI Ready</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-slate-900 leading-[1.28] tracking-tight">
                زیرساخت ابری <span className="text-indigo-600">چندسازمانی</span> برای نسل جدید
                مدیریت آموزش آنلاین
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                یک هسته نرم‌افزاری مشترک، فضای کاری کاملاً مستقل برای هر آموزشگاه و سازمان. از
                ثبت‌نام دانشجو و کلاس زنده BigBlueButton تا حضور و غیاب خودکار، تکالیف، آزمون،
                کارنامه و کنترل ظرفیت مرکزی.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition"
                >
                  <span>راه‌اندازی فضای کاری سازمان</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200/80 transition"
                >
                  <span>ورود به دموی تعاملی (۵ نقش)</span>
                </Link>
              </div>

              {/* Live Infrastructure Metrics Strip */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-xl">
                <div>
                  <p className="text-2xl font-extrabold text-slate-900">
                    {formatNumber(stats?.maxConcurrentRooms ?? 3)} کلاس
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    هم‌زمان مستقل ({formatNumber(stats?.activeLiveRooms ?? 0)} فعال الان)
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-slate-900">
                    {formatNumber(stats?.maxParticipantsPerRoom ?? 50)} نفر
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">ظرفیت هدف هر اتاق زنده</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-indigo-600">
                    {formatNumber(stats?.totalTheoreticalCapacity ?? 150)} نفر
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">ظرفیت نظری هم‌زمان · ۹۹.۵٪ SLA</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden border border-slate-200/90 shadow-2xl shadow-slate-900/8 bg-slate-50">
                <img
                  src="/images/hero-lms.png"
                  alt="معماری پلتفرم آموزشی ابری چندسازمانی پارامیس"
                  className="w-full h-[340px] sm:h-[390px] object-cover"
                />
                <div className="absolute bottom-4 inset-x-4 bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        خوشه کلاس آنلاین BigBlueButton
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono ltr-num">
                        {stats?.bbbNodeHost ?? "bbb-node-01.paramistech.ir"}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold whitespace-nowrap">
                    {formatNumber(stats?.activeLiveRooms ?? 2)}/{formatNumber(stats?.maxConcurrentRooms ?? 3)} اتاق زنده
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live BBB & Features Section */}
      <section id="classroom" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
            قلب تجربه محصول
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            کلاس آنلاین اختصاصی با موتور BigBlueButton
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            امضای امن درخواست‌ها در سمت سرور، کنترل ظرفیت مرکزی بین سازمان‌ها، اتاق انتظار،
            حضور و غیاب خودکار و چرخه کامل ضبط و بازپخش جلسات.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {BBB_CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="surface-card p-6 hover:border-indigo-200 transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Four Independent Workspaces */}
      <section id="features" className="bg-white border-y border-slate-200/70 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <span className="text-xs font-bold text-indigo-600">سیستم RBAC چندلایه</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
                چهار فضای کاربری مستقل و هدفمند
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 bg-slate-100 p-1.5 rounded-2xl">
              {WORKSPACE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.title}
                </button>
              ))}
            </div>
          </div>

          <div className="surface-card p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-gradient-to-br from-white to-slate-50/70">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                {selectedWorkspace.badge}
              </span>
              <h3 className="text-2xl font-extrabold text-slate-900">
                تجربه کاربری اختصاصی {selectedWorkspace.title}
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {selectedWorkspace.desc}
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-800"
                >
                  <span>مشاهده و تست زنده این پنل</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {selectedWorkspace.points.map((pt) => (
                <div
                  key={pt}
                  className="p-4 rounded-xl bg-white border border-slate-200/80 flex items-start gap-3"
                >
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-sm font-medium text-slate-800 leading-snug">{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Tenant Pilot Organizations */}
      <section id="tenants" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <span className="text-xs font-bold text-indigo-600">Multi-Tenancy & Isolation</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              جداسازی کامل داده‌ها و زیردامنه اختصاصی برای هر سازمان
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              هر رکورد آموزشی با <code className="font-mono text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">tenant_id</code> و
              سیاست‌های دفاع در عمق <strong className="text-slate-800">PostgreSQL Row-Level Security</strong> محافظت می‌شود.
              یک کاربر می‌تواند با نقش‌های متفاوت عضو چند سازمان باشد و در کسری از ثانیه بین فضاهای کاری جابه‌جا شود.
            </p>
            <div className="space-y-2.5 pt-2 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-indigo-600" />
                <span>جداسازی اجباری در لایه Backend، دیتابیس و فایل‌ها</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-indigo-600" />
                <span>پشتیبانی از زیردامنه اختصاصی و دامنه سفارشی مشتری</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>تفکیک دوره آموزشی از کلاس‌های اجرایی و گروه‌های دانشجویی</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(data?.sampleTenants ?? []).slice(0, 3).map((t) => (
              <div
                key={t.id}
                className="surface-card p-5 flex flex-col justify-between gap-4 border-t-4"
                style={{ borderTopColor: t.brandColor }}
              >
                <div>
                  <div
                    className="w-10 h-10 rounded-xl text-white flex items-center justify-center mb-3"
                    style={{ backgroundColor: t.brandColor }}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{t.name}</h3>
                  <p className="text-[11px] font-mono text-slate-400 mt-1 ltr-num text-end truncate">
                    {t.slug}.lms.paramistech.ir
                  </p>
                  <p className="text-xs text-slate-600 mt-2.5 leading-relaxed line-clamp-3">
                    {t.description}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-700 font-bold">فضای کاری فعال</span>
                  {t.customDomain ? (
                    <span className="text-amber-700 font-medium">دامنه اختصاصی</span>
                  ) : (
                    <span className="text-slate-400">زیردامنه SaaS</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SaaS Pricing Plans */}
      <section id="pricing" className="bg-white border-t border-slate-200/70 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold text-indigo-600">سیستم مرکزی Entitlements</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
              پلن‌های اشتراک شفاف و قابل ارتقا
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              ظرفیت کلاس آنلاین هم‌زمان از تعداد کاربران ثبت‌نامی تفکیک شده تا متناسب با نیاز واقعی
              سازمان خود هزینه کنید.
            </p>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 mt-6">
              <button
                onClick={() => setCycle("monthly")}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  cycle === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                پرداخت ماهانه
              </button>
              <button
                onClick={() => setCycle("yearly")}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  cycle === "yearly" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                پرداخت سالانه (۲ ماه رایگان)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {(data?.plans ?? []).map((plan) => {
              const price = cycle === "yearly" ? plan.priceYearlyToman : plan.priceMonthlyToman;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-7 flex flex-col justify-between border transition ${
                    plan.isPopular
                      ? "bg-slate-900 text-white border-slate-900 shadow-xl scale-[1.01]"
                      : "bg-white text-slate-900 border-slate-200 shadow-sm"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-extrabold">{plan.nameFa}</h3>
                      {plan.isPopular && (
                        <span className="px-2.5 py-1 rounded-full bg-indigo-500 text-white text-[10px] font-bold">
                          پیشنهادی
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        plan.isPopular ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {plan.subtitleFa}
                    </p>

                    <div className="my-6 pb-6 border-b border-current/10">
                      <p className="text-2xl font-extrabold tracking-tight">{formatToman(price)}</p>
                      <p
                        className={`text-xs mt-1 ${
                          plan.isPopular ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        {cycle === "yearly" ? "به‌ازای هر سال اشتراک" : "به‌ازای هر ماه اشتراک"}
                      </p>
                    </div>

                    <ul className="space-y-3 text-sm">
                      {plan.featuresJson.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              plan.isPopular ? "text-emerald-400" : "text-indigo-600"
                            }`}
                          />
                          <span className={plan.isPopular ? "text-slate-200" : "text-slate-700"}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/register?plan=${plan.code}`}
                    className={`mt-8 w-full py-3 rounded-xl text-center text-sm font-bold transition block ${
                      plan.isPopular
                        ? "bg-indigo-500 hover:bg-indigo-400 text-white"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    شروع با {plan.nameFa}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <ParamisLogo dark subtitle="پلتفرم ابری چندسازمانی آموزش آنلاین" />
            <p className="text-xs text-slate-400 max-w-md">
              دامنه اصلی: <span className="font-mono ltr-num">lms.paramistech.ir</span> — یک محصول،
              چندین سازمان، یک تجربه آموزشی یکپارچه و جداسازی کامل داده‌ها.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" />
              <span>{formatNumber(stats?.tenantsCount ?? 3)} سازمان فعال</span>
            </div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>{formatNumber(stats?.coursesCount ?? 4)} دوره منتشرشده</span>
            </div>
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-amber-400" />
              <span>{formatNumber(stats?.usersCount ?? 12)} کاربر ثبت‌شده</span>
            </div>
            <Link href="/status" className="text-white hover:text-indigo-300 font-semibold">
              وضعیت سرویس و نقشه راه
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
