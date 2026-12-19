"use client";

import { PasswordInput } from "@/components/PasswordInput";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarCheck, Mail, MonitorPlay, ShieldCheck, Sparkles, Video } from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Field, Input, ToastBanner } from "@/components/ui";

const HIGHLIGHTS = [
  { icon: Video, title: "کلاس زنده با یک کلیک", text: "بدون نصب برنامه، مستقیم از مرورگر یا گوشی" },
  { icon: CalendarCheck, title: "حضور و غیاب خودکار", text: "ورود و خروج و میزان مشارکت ثبت می‌شود" },
  { icon: MonitorPlay, title: "بازپخش جلسات", text: "هر جلسه‌ای را که از دست دادید دوباره ببینید" },
];

function BrandPanel() {
  return (
    <section className="relative hidden lg:flex flex-col justify-between overflow-hidden rounded-[2rem] hero-mesh p-10 xl:p-12 text-white min-h-[640px]">
      <div className="absolute inset-0 grid-dots opacity-30 [mask-image:radial-gradient(circle_at_70%_20%,black,transparent_70%)]" aria-hidden="true" />
      <div className="relative">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/20 px-3.5 py-1.5 text-[12px] font-bold backdrop-blur">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          سامانه‌ی آموزش آنلاین پارامیس
        </span>
        <h1 className="mt-8 text-[34px] xl:text-[40px] font-black leading-[1.45] tracking-tight">
          کلاس‌ها، تکالیف و آزمون‌ها؛
          <br />
          همه در یک جا.
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-8 text-white/75">
          وارد شوید تا کلاس‌های امروز، تکلیف‌های باز و نمره‌هایتان را ببینید.
        </p>
      </div>
      <ul className="relative grid gap-3">
        {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-4 rounded-2xl bg-white/[0.07] ring-1 ring-white/10 p-4 backdrop-blur">
            <span className="grid place-items-center w-11 h-11 rounded-xl bg-white/15 shrink-0">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold">{title}</span>
              <span className="block text-[13px] text-white/70 mt-0.5">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password: secret }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "ایمیل/موبایل یا رمز عبور درست نیست.");
        return;
      }
      router.push(data.redirectTo || "/app");
      router.refresh();
    } catch {
      setError("اتصال به سرور برقرار نشد. اینترنت خود را بررسی کنید و دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-bg p-3 sm:p-4 lg:p-5">
      <div className="mx-auto max-w-7xl grid lg:grid-cols-[1.05fr_1fr] gap-5 min-h-[calc(100dvh-2.5rem)]">
        <BrandPanel />
        <div className="flex flex-col">
          <header className="flex items-center justify-between gap-3 px-1 sm:px-3 py-2">
            <Link href="/" className="rounded-lg">
              <ParamisLogo subtitle="lms.paramistech.ir" />
            </Link>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <Link href="/" className="text-xs font-semibold text-ink-2 hover:text-ink px-3 py-2 rounded-lg hover:bg-fill transition-colors">
                صفحه‌ی اصلی
              </Link>
            </div>
          </header>

          <main className="flex-1 grid place-items-center px-1 sm:px-6 py-8">
            <div className="w-full max-w-[420px] animate-rise">
              <div className="mb-8">
                <h2 className="text-[28px] font-black tracking-tight text-ink">ورود به حساب</h2>
                <p className="mt-2 text-sm leading-7 text-ink-2">
                  با ایمیل یا شماره موبایلی که سازمان برایتان ثبت کرده وارد شوید.
                </p>
              </div>

              <ToastBanner message={error} type="error" onClose={() => setError(null)} />

              <form onSubmit={handleSubmit} className="space-y-5 mt-2" noValidate={false}>
                <Field label="ایمیل یا شماره موبایل" required htmlFor="login-id">
                  <Input
                    id="login-id"
                    required
                    dir="ltr"
                    icon={Mail}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@example.com یا 0912…"
                    autoComplete="username"
                    inputMode="email"
                    className="text-left h-12"
                    autoFocus
                  />
                </Field>

                <Field label="رمز عبور" required htmlFor="login-pw">
                  <PasswordInput
                    id="login-pw"
                    required
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </Field>

                <div className="flex items-center justify-end -mt-1">
                  <Link href="/forgot-password" className="text-xs font-bold text-primary hover:underline rounded">
                    رمز را فراموش کرده‌اید؟
                  </Link>
                </div>

                <Button type="submit" size="lg" block loading={loading} iconEnd={ArrowLeft} className="h-12 rounded-2xl">
                  {loading ? "در حال ورود…" : "ورود"}
                </Button>
              </form>

              <div className="mt-6 rounded-2xl border border-line bg-surface p-4 flex gap-3">
                <span className="grid place-items-center w-10 h-10 rounded-xl bg-primary-soft text-primary shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <p className="text-[13px] leading-6 text-ink-2">
                  <b className="text-ink">دانشجو یا استاد هستید؟</b> حساب شما را مدیر آموزشگاه می‌سازد. اگر اطلاعات ورود ندارید، از آموزشگاه خود بخواهید.{" "}
                  <Link href="/help/join" className="font-bold text-primary hover:underline">راهنمای ورود به کلاس</Link>
                </p>
              </div>

              <p className="mt-6 text-center text-xs text-ink-2">
                مدیر آموزشگاه هستید و هنوز فضای کاری ندارید؟{" "}
                <Link href="/register" className="font-bold text-primary hover:underline">ساخت فضای کاری</Link>
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
