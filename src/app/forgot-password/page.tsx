"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { ToastBanner } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "خطا در ثبت درخواست");
        return;
      }
      setMessage(data.message ?? "درخواست ثبت شد.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center py-10 px-4">
      <div className="w-full max-w-md surface-card p-7 sm:p-9">
        <Link href="/login" className="inline-block mb-6">
          <ParamisLogo subtitle="بازیابی رمز عبور" />
        </Link>
        <h1 className="text-xl font-extrabold text-ink">بازیابی رمز عبور</h1>
        <p className="text-sm text-ink-3 mt-1 mb-6">
          ایمیل حساب کاربری خود را وارد کنید تا لینک بازیابی ارسال شود.
        </p>

        <ToastBanner message={error} type="error" onClose={() => setError(null)} />
        <ToastBanner message={message} type="success" onClose={() => setMessage(null)} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1.5">ایمیل</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-3 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                dir="ltr"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.ir"
                className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-line bg-fill/60 focus:bg-surface focus:border-blue-500 focus:outline-none text-sm text-left"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading} aria-busy={(loading) || undefined}
            className="w-full py-3 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{loading ? "در حال ارسال..." : "ارسال لینک بازیابی"}</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-line text-center text-xs text-ink-2">
          <Link href="/login" className="text-primary font-bold hover:underline">
            بازگشت به صفحه ورود
          </Link>
        </div>
      </div>
    </div>
  );
}
