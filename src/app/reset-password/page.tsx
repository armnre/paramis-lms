"use client";

import { PasswordInput } from "@/components/PasswordInput";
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
      <h1 className="text-xl font-extrabold text-ink">رمز عبور جدید</h1>
      <p className="text-sm text-ink-3 mt-1 mb-6">
        رمز عبور جدید باید حداقل ۸ کاراکتر باشد.
      </p>

      <ToastBanner message={error} type="error" onClose={() => setError(null)} />

      {!token ? (
        <p className="text-sm text-danger-deep bg-danger-soft border border-danger/30 rounded-xl p-4">
          توکن بازیابی یافت نشد. لطفاً از صفحه «فراموشی رمز عبور» درخواست جدید ثبت کنید.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1.5">رمز عبور جدید</label>
            <PasswordInput
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
            />
          </div>
          <button
            type="submit"
            disabled={loading} aria-busy={(loading) || undefined}
            className="w-full py-3 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-60 text-white font-bold text-sm transition cursor-pointer"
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
      <Suspense fallback={<div className="text-sm text-ink-3">در حال بارگذاری...</div>}>
        <ResetInner />
      </Suspense>
    </div>
  );
}
