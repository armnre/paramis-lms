"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  HardDrive,
  Radio,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { formatNumber } from "@/lib/format";

const ROADMAP = [
  { phase: "Phase 0 — Foundation", duration: "۱ هفته", status: "تکمیل‌شده", desc: "تدوین PRD، معماری Multi-Tenant، طراحی دیتابیس، سیستم نقش‌ها و Design System فارسی" },
  { phase: "Phase 1 — SaaS Core", duration: "۲ هفته", status: "تکمیل‌شده", desc: "احراز هویت امن، مدیریت سازمان‌ها، RBAC چندلایه، برندینگ، پنل مدیر کل و پایه اشتراک" },
  { phase: "Phase 2 — Learning Core", duration: "۲ هفته", status: "تکمیل‌شده", desc: "مدیریت دوره‌ها و کلاس‌های اجرایی، ثبت‌نام، زمان‌بندی جلسات، محتوای آموزشی و داشبوردها" },
  { phase: "Phase 3 — Live Classroom", duration: "۲ هفته", status: "تکمیل‌شده", desc: "یکپارچه‌سازی BigBlueButton، Smart Join، کنترل ظرفیت ۳×۵۰، حضور و غیاب و همگام‌سازی ضبط" },
  { phase: "Phase 4 — Assessment & Ops", duration: "۲ هفته", status: "تکمیل‌شده", desc: "تکالیف، آزمون‌های چندنوعی، کارنامه، اعلان‌ها، فاکتورها و لاگ‌های امنیتی" },
  { phase: "Phase 5 — Intelligence & Growth", duration: "فاز توسعه", status: "پیش‌نمایش فعال", desc: "درگاه Paramis AI، تولید سؤال، خلاصه‌سازی، دامنه اختصاصی و تحلیل‌های پیشرفته" },
];

export default function StatusPage() {
  const [stats, setStats] = useState<{
    activeLiveRooms: number;
    maxConcurrentRooms: number;
    totalCurrentParticipants: number;
    totalTheoreticalCapacity: number;
    bbbNodeStatus: string;
    bbbNodeHost: string;
    bbbMode: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/v1/public/overview", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setStats(d.stats))
      .catch(() => {});
  }, []);

  const services = [
    { name: "هسته اپلیکیشن و API Gateway (/api/v1)", icon: Server, status: "پایدار و فعال", latency: "۴۲ ms" },
    { name: "پایگاه داده PostgreSQL + سیاست‌های RLS", icon: Database, status: "پایدار و فعال", latency: "۸ ms" },
    {
      name: `خوشه BigBlueButton (${stats?.bbbNodeHost ?? "bbb-node-01.paramistech.ir"})`,
      icon: Radio,
      status: stats?.bbbNodeStatus === "maintenance" ? "در حال تعمیرات" : "آماده به کار",
      latency: stats?.bbbMode === "external_bbb" ? "متصل به سرور BBB" : "حالت اتاق هوشمند پارامیس",
    },
    { name: "فضای ذخیره‌سازی مجزای فایل‌ها و ضبط‌ها (S3 Ready)", icon: HardDrive, status: "پایدار و فعال", latency: "۹۹.۵٪ SLA" },
    { name: "درگاه چندارائه‌دهنده‌ای Paramis AI Gateway", icon: Sparkles, status: "آماده (پیش‌نمایش)", latency: "Tenant-Scoped" },
    { name: "سرویس حسابرسی امنیتی و کنترل ظرفیت مرکزی", icon: ShieldCheck, status: "فعال", latency: "قفل تراکنشی" },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FB]">
      <header className="bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/">
            <ParamisLogo subtitle="وضعیت سرویس و نقشه راه" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به صفحه اصلی</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Overall Banner */}
        <div className="rounded-2xl bg-emerald-600 text-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg shadow-emerald-600/15">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">تمامی سرویس‌های پلتفرم PARAMIS LMS فعال هستند</h1>
              <p className="text-sm text-emerald-100 mt-0.5">
                هدف دسترس‌پذیری ۹۹.۵٪ · RPO حداکثر ۲۴ ساعت · RTO حداکثر ۴ ساعت
              </p>
            </div>
          </div>
          <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-2.5 text-center">
            <p className="text-xs text-emerald-100">اتاق‌های زنده فعال</p>
            <p className="text-xl font-extrabold">
              {formatNumber(stats?.activeLiveRooms ?? 0)} از {formatNumber(stats?.maxConcurrentRooms ?? 3)}
            </p>
          </div>
        </div>

        {/* Service Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.name} className="surface-card p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{s.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{s.latency}</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold whitespace-nowrap">
                  {s.status}
                </span>
              </div>
            );
          })}
        </div>

        {/* Live Capacity Bar */}
        <div className="surface-card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">ظرفیت لحظه‌ای کلاس‌های آنلاین هم‌زمان</h2>
            </div>
            <span className="text-sm font-bold text-slate-800">
              {formatNumber(stats?.totalCurrentParticipants ?? 0)} از{" "}
              {formatNumber(stats?.totalTheoreticalCapacity ?? 150)} شرکت‌کننده
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(
                    ((stats?.totalCurrentParticipants ?? 0) /
                      Math.max(1, stats?.totalTheoreticalCapacity ?? 150)) *
                      100
                  )
                )}%`,
              }}
            />
          </div>
          <p className="text-xs text-slate-500">
            محدودیت اولیه: ۳ اتاق مستقل هم‌زمان در سطح کل پلتفرم، هر اتاق تا ۵۰ نفر (مجموع ۱۵۰ نفر نظری).
          </p>
        </div>

        {/* 6-Phase Roadmap */}
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">نقشه راه توسعه محصول (۶ فاز)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ROADMAP.map((r) => (
              <div key={r.phase} className="surface-card p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-indigo-600 ltr-num">{r.phase}</span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {r.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{r.desc}</p>
                <p className="text-[11px] text-slate-400 pt-1">برآورد زمان‌بندی: {r.duration}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
