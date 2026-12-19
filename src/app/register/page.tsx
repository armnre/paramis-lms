"use client";

import { PasswordInput } from "@/components/PasswordInput";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, Check } from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { ToastBanner } from "@/components/ui";

const BRAND_COLORS = [
  { hex: "#4F46E5", name: "نیلی سلطنتی" },
  { hex: "#0D9488", name: "فیروزه‌ای" },
  { hex: "#D97706", name: "کهربایی" },
  { hex: "#2563EB", name: "آبی ابری" },
  { hex: "#7C3AED", name: "بنفش مدرن" },
  { hex: "#E11D48", name: "زرشکی" },
];

export default function RegisterTenantPage() {
  const router = useRouter();
  const [organizationName, setOrganizationName] = useState("");
  const [slug, setSlug] = useState("");
  const [brandColor, setBrandColor] = useState("#4F46E5");
  const [planCode, setPlanCode] = useState<"starter" | "professional" | "enterprise">("professional");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [description, setDescription] = useState("");
  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Deferred so this effect never writes state synchronously.
    const timer = setTimeout(() => {
      const p = new URLSearchParams(window.location.search).get("plan");
      if (p === "starter" || p === "professional" || p === "enterprise") {
        setPlanCode(p);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register-tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName,
          slug: slug.toLowerCase().trim(),
          brandColor,
          planCode,
          billingCycle,
          description,
          ownerFullName,
          ownerEmail,
          ownerPhone,
          ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ثبت‌نام سازمان");
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-bg py-8 sm:py-12 px-4 relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[340px] hero-mesh opacity-95 [mask-image:linear-gradient(to_bottom,black_40%,transparent)]" aria-hidden="true" />
      <div className="max-w-3xl mx-auto relative">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link href="/">
            <ParamisLogo accent={brandColor} dark subtitle="راه‌اندازی فضای کاری آموزشی" />
          </Link>
          <Link href="/login" className="text-xs font-bold text-white/90 hover:text-white bg-white/10 ring-1 ring-white/20 rounded-full px-3.5 py-2 backdrop-blur whitespace-nowrap">
            قبلاً ثبت‌نام کرده‌اید؟ ورود
          </Link>
        </div>

        <div className="surface-card p-6 sm:p-10 rounded-[1.75rem] shadow-[var(--shadow-xl)] animate-rise">
          <div className="flex items-center gap-3 mb-6">
            <div
              className="w-11 h-11 rounded-2xl text-white flex items-center justify-center"
              style={{ backgroundColor: brandColor }}
            >
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-ink">ساخت فضای کاری آموزشگاه</h1>
              <p className="text-xs text-ink-3 mt-0.5">
                فضای کاری کاملاً مستقل با زیردامنه، برندینگ و پایگاه داده ایزوله‌شده در چند ثانیه ساخته می‌شود.
              </p>
            </div>
          </div>

          <ToastBanner message={error} type="error" onClose={() => setError(null)} />

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">نام آموزشگاه / سازمان *</label>
                <input
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="مثلاً: آکادمی نوآوری سپهر"
                  className="w-full px-3.5 py-2.5 h-12 rounded-xl border border-line bg-surface text-sm text-ink placeholder:text-ink-3 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">شناسه زیردامنه (انگلیسی) *</label>
                <div className="flex items-center rounded-xl border border-line overflow-hidden" dir="ltr">
                  <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").toLowerCase())}
                    placeholder="sepehr-academy"
                    className="w-full px-3 py-2.5 text-sm font-mono focus:outline-none"
                  />
                  <span className="px-2.5 py-2.5 bg-fill text-ink-3 text-[11px] font-mono border-l border-line whitespace-nowrap">
                    .lms.paramistech.ir
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">پلن اشتراک اولیه</label>
                <select
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value as "starter" | "professional" | "enterprise")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm bg-surface focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                >
                  <option value="starter">پلن شروع (Starter) — تا ۸۰ کاربر، ۱ اتاق</option>
                  <option value="professional">پلن حرفه‌ای (Professional) — تا ۳۵۰ کاربر، ۲ اتاق + AI</option>
                  <option value="enterprise">پلن سازمانی (Enterprise) — تا ۲۰۰۰ کاربر، ۳ اتاق + دامنه</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">دوره اشتراک</label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as "monthly" | "yearly")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm bg-surface focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                >
                  <option value="monthly">ماهانه (شامل دوره آزمایشی)</option>
                  <option value="yearly">سالانه (۲ ماه تخفیف ویژه)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-2">رنگ برند سازمانی</label>
              <div className="flex flex-wrap items-center gap-2.5">
                {BRAND_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setBrandColor(c.hex)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      brandColor === c.hex ? "border-slate-900 bg-fill font-bold" : "border-line"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center text-white"
                      style={{ backgroundColor: c.hex }}
                    >
                      {brandColor === c.hex && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1.5">توضیح کوتاه درباره مجموعه</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="زمینه فعالیت آموزشی سازمان شما..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
              />
            </div>

            <div className="pt-4 border-t border-line">
              <h2 className="text-sm font-extrabold text-ink mb-4">اطلاعات مالک / مدیر اولیه سازمان</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1.5">نام و نام خانوادگی *</label>
                  <input
                    required
                    value={ownerFullName}
                    onChange={(e) => setOwnerFullName(e.target.value)}
                    placeholder="مثلاً: دکتر رضا علوی"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1.5">شماره موبایل</label>
                  <input
                    dir="ltr"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="09121234567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-left focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1.5">ایمیل سازمانی *</label>
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="admin@sepehr.ir"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-left focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1.5">رمز عبور (حداقل ۸ کاراکتر، شامل حرف و عدد) *</label>
                  <PasswordInput
                    required
                    minLength={6}
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading} aria-busy={(loading) || undefined}
              style={{ backgroundColor: brandColor }}
              className="w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-md hover:opacity-95 disabled:opacity-60 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loading ? "در حال ساخت فضای کاری مستقل..." : "ایجاد سازمان و ورود به داشبورد"}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
