"use client";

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
    <div className="min-h-screen bg-[#F6F8FB] py-10 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Link href="/">
            <ParamisLogo accent={brandColor} subtitle="راه‌اندازی فضای کاری SaaS" />
          </Link>
          <Link href="/login" className="text-xs font-bold text-slate-600 hover:text-indigo-600">
            قبلاً ثبت‌نام کرده‌اید؟ ورود
          </Link>
        </div>

        <div className="surface-card p-7 sm:p-9">
          <div className="flex items-center gap-3 mb-6">
            <div
              className="w-11 h-11 rounded-2xl text-white flex items-center justify-center"
              style={{ backgroundColor: brandColor }}
            >
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">ثبت‌نام و ساخت سازمان جدید</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                فضای کاری کاملاً مستقل با زیردامنه، برندینگ و پایگاه داده ایزوله‌شده در چند ثانیه ساخته می‌شود.
              </p>
            </div>
          </div>

          <ToastBanner message={error} type="error" onClose={() => setError(null)} />

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">نام آموزشگاه / سازمان *</label>
                <input
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="مثلاً: آکادمی نوآوری سپهر"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">شناسه زیردامنه (انگلیسی) *</label>
                <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden" dir="ltr">
                  <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").toLowerCase())}
                    placeholder="sepehr-academy"
                    className="w-full px-3 py-2.5 text-sm font-mono focus:outline-none"
                  />
                  <span className="px-2.5 py-2.5 bg-slate-100 text-slate-500 text-[11px] font-mono border-l border-slate-200 whitespace-nowrap">
                    .lms.paramistech.ir
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">پلن اشتراک اولیه</label>
                <select
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value as "starter" | "professional" | "enterprise")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="starter">پلن شروع (Starter) — تا ۸۰ کاربر، ۱ اتاق</option>
                  <option value="professional">پلن حرفه‌ای (Professional) — تا ۳۵۰ کاربر، ۲ اتاق + AI</option>
                  <option value="enterprise">پلن سازمانی (Enterprise) — تا ۲۰۰۰ کاربر، ۳ اتاق + دامنه</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">دوره اشتراک</label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as "monthly" | "yearly")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="monthly">ماهانه (شامل دوره آزمایشی)</option>
                  <option value="yearly">سالانه (۲ ماه تخفیف ویژه)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">رنگ برند سازمانی</label>
              <div className="flex flex-wrap items-center gap-2.5">
                {BRAND_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setBrandColor(c.hex)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                      brandColor === c.hex ? "border-slate-900 bg-slate-50 font-bold" : "border-slate-200"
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
              <label className="block text-xs font-bold text-slate-700 mb-1.5">توضیح کوتاه درباره مجموعه</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="زمینه فعالیت آموزشی سازمان شما..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h2 className="text-sm font-extrabold text-slate-900 mb-4">اطلاعات مالک / مدیر اولیه سازمان</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">نام و نام خانوادگی *</label>
                  <input
                    required
                    value={ownerFullName}
                    onChange={(e) => setOwnerFullName(e.target.value)}
                    placeholder="مثلاً: دکتر رضا علوی"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">شماره موبایل</label>
                  <input
                    dir="ltr"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="09121234567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-left focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">ایمیل سازمانی *</label>
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="admin@sepehr.ir"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-left focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رمز عبور (حداقل ۶ کاراکتر) *</label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    dir="ltr"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-left focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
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
