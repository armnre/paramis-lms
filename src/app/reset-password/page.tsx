"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { ToastBanner } from "@/components/ui";

function ResetInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در تغییر رمز عبور");
        return;
      }
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md surface-card p-7 sm:p-9">
      <Link href="/login" className="inline-block mb-6">
        <ParamisLogo subtitle="تعیین رمز عبور جدید" />
      </Link>
      <h1 className="text-xl font-extrabold text-slate-900">رمز عبور جدید</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">
        رمز عبور جدید باید حداقل ۸ کاراکتر باشد.
      </p>

      <ToastBanner message={error} type="error" onClose={() => setError(null)} />

      {!token ? (
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-4">
          توکن بازیابی یافت نشد. لطفاً از صفحه «فراموشی رمز عبور» درخواست جدید ثبت کنید.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">رمز عبور جدید</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-500 focus:outline-none text-sm text-left"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-sm transition cursor-pointer"
          >
            {loading ? "در حال ذخیره..." : "تغییر رمز عبور"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center py-10 px-4">
      <Suspense fallback={<div className="text-sm text-slate-500">در حال بارگذاری...</div>}>
        <ResetInner />
      </Suspense>
    </div>
  );
}
