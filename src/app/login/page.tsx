"use client";

import { PasswordInput } from "@/components/PasswordInput";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  GraduationCap,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Field, Input, ToastBanner } from "@/components/ui";

const DEMO_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS !== "false" &&
  (process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === "true");

const DEMO_ACCOUNTS = [
  {
    label: "مدیر کل پلتفرم",
    sub: "کنترل SaaS، ظرفیت BBB و سازمان‌های مشتری",
    email: "superadmin@paramistech.ir",
    badge: "Super Admin",
    icon: ShieldCheck,
    tint: "#0A1A30",
  },
  {
    label: "مالک آکادمی پارس",
    sub: "دکتر سارا محمدی · پلن حرفه‌ای",
    email: "owner-a@paramistech.ir",
    badge: "academy-a",
    icon: Building2,
    tint: "#1E6FF1",
  },
  {
    label: "مالک آموزشگاه آتیه",
    sub: "آرش کریمی · پلن شروع",
    email: "owner-b@paramistech.ir",
    badge: "academy-b",
    icon: Building2,
    tint: "#19A878",
  },
  {
    label: "استاد چندسازمانی",
    sub: "امیرحسین نوری · عضو هم‌زمان دو سازمان",
    email: "instructor@paramistech.ir",
    badge: "Instructor",
    icon: UserCheck,
    tint: "#12B3A8",
  },
  {
    label: "دانشجوی دوره",
    sub: "مریم رضایی · دانشجو در سازمان A",
    email: "student-a@paramistech.ir",
    badge: "Student",
    icon: GraduationCap,
    tint: "#0EA5E9",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doLogin = async (idVal: string, pwVal: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: idVal, password: pwVal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "اطلاعات ورود نادرست است");
        return;
      }
      router.push(data.redirectTo || "/app");
      router.refresh();
    } catch {
      setError("خطا در ارتباط با سرور. لطفاً مجدداً تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doLogin(identifier, password);
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      {/* Top strip */}
      <header className="px-4 sm:px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Link href="/">
            <ParamisLogo subtitle="lms.paramistech.ir" />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link
              href="/"
              className="text-xs font-semibold text-ink-2 hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-fill"
            >
              بازگشت به صفحه اصلی
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center px-4 sm:px-6 py-8">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Brand / value side */}
          <div className="order-2 lg:order-1">
            <div
              className="rounded-3xl p-8 sm:p-10 border overflow-hidden"
              style={{
                background: "linear-gradient(150deg,#0A1A30 0%,#0F2A4F 55%,#0B5E66 100%)",
                borderColor: "rgba(255,255,255,0.08)",
              }}
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/10 text-white/80 text-[11px] font-bold mb-6">
                <Sparkles className="w-3.5 h-3.5 text-[#9CC3FF]" aria-hidden="true" />
                پلتفرم ابری چندسازمانی آموزش
              </div>

              <h1 className="text-white text-2xl sm:text-[30px] font-extrabold leading-[1.45]">
                یک تجربه آموزشی یکپارچه،
                <br />
                برای هر سازمان، کاملاً مستقل.
              </h1>

              <p className="text-white/65 text-sm leading-8 mt-4 max-w-lg">
                از کلاس آنلاین BigBlueButton تا حضور و غیاب خودکار، تکالیف، آزمون و کارنامه — همه در یک
                فضای کاری امن با جداسازی کامل داده‌ها.
              </p>

              <ul className="space-y-3 mt-8">
                {[
                  "کلاس‌های آنلاین هم‌زمان با کنترل ظرفیت مرکزی",
                  "جداسازی کامل داده سازمان‌ها با PostgreSQL RLS",
                  "داشبورد اختصاصی دانشجو، استاد و مدیر سازمان",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary/25 text-[#9CC3FF] flex items-center justify-center shrink-0 mt-0.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M20 6L9 17l-5-5"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <span className="text-white/80 text-sm leading-7">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Login form */}
          <div className="order-1 lg:order-2">
            <div className="animate-rise surface-card p-7 sm:p-9">
              <div>
                <p className="text-eyebrow mb-1.5">ورود به سامانه</p>
                <h2 className="text-title">خوش آمدید</h2>
                <p className="text-sm text-ink-2 mt-2 leading-7">
                  با ایمیل یا شماره موبایل سازمانی خود وارد فضای کاری شوید.
                </p>
              </div>

              <div className="mt-5">
                <ToastBanner message={error} type="error" onClose={() => setError(null)} />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                <Field label="ایمیل یا شماره موبایل" required htmlFor="login-id">
                  <Input
                    id="login-id"
                    type="text"
                    required
                    dir="ltr"
                    icon={Mail}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="owner-a@paramistech.ir"
                    autoComplete="username"
                    className="text-left"
                  />
                </Field>

                <Field label="رمز عبور" required htmlFor="login-pw">
                  <PasswordInput
                    id="login-pw"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </Field>

                <div className="flex items-center justify-between pt-1">
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-primary hover:underline rounded"
                  >
                    رمز عبور را فراموش کرده‌ام
                  </Link>
                </div>

                <Button type="submit" variant="primary" size="lg" block loading={loading} iconEnd={ArrowLeft}>
                  {loading ? "در حال بررسی اطلاعات..." : "ورود به سامانه"}
                </Button>
              </form>

              <div className="mt-6 pt-6 border-t border-divider text-center">
                <p className="text-xs text-ink-2 leading-6">
                  آکادمی یا سازمان جدیدی دارید؟{" "}
                  <Link href="/register" className="text-primary font-bold hover:underline">
                    ایجاد فضای کاری مستقل
                  </Link>
                </p>
              </div>
            </div>

            {/* Demo accounts */}
            {DEMO_ENABLED && (
              <div className="mt-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                  <p className="text-xs font-bold text-body-2">
                    حساب‌های آزمایشی — رمز عبور همه:{" "}
                    <code className="font-mono bg-primary-soft text-primary px-1.5 py-0.5 rounded">
                      Paramis123!
                    </code>
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setIdentifier(acc.email);
                        setPassword("Paramis123!");
                        doLogin(acc.email, "Paramis123!");
                      }}
                      className="surface-card p-3 flex items-center gap-3 hover:border-[rgba(30, 111, 241,0.32)] hover:shadow-[var(--shadow-md)] hover:-translate-y-px transition-all text-start cursor-pointer disabled:opacity-50 disabled:translate-y-0"
                    >
                      <div
                        className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: acc.tint }}
                      >
                        <acc.icon className="w-[18px] h-[18px]" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink truncate">{acc.label}</p>
                        <p className="text-[10px] text-ink-3 truncate">{acc.sub}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
