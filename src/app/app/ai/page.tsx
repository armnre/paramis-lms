"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Send, Sparkles } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { PageHeader, ToastBanner } from "@/components/ui";

const MODES = [
  { id: "quiz_generator", label: "تولید سؤال و آزمون" },
  { id: "lesson_summary", label: "خلاصه‌سازی درس و PDF" },
  { id: "study_plan", label: "پیشنهاد مسیر مطالعه" },
  { id: "qa_assistant", label: "دستیار پرسش‌وپاسخ دوره" },
] as const;

export default function ParamisAiPage() {
  const { me } = useWorkspace();
  const aiEnabled = Boolean(me?.activeTenant?.plan?.aiGatewayEnabled);

  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [courseId, setCourseId] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("quiz_generator");
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/courses", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.courses?.length) {
          setCourses(d.courses);
          setCourseId(d.courses[0].id);
        }
      });
  }, []);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/ai/gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, courseId: courseId || undefined, prompt }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error ?? "خطا در درگاه هوش مصنوعی");
        return;
      }
      setOutput(d.output);
      setProvider(d.provider);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="دستیار هوشمند Paramis AI (AI Gateway)"
        subtitle="معماری درگاه چندارائه‌دهنده‌ای آماده برای تولید سؤال، خلاصه‌سازی منابع فارسی و پیشنهاد مسیر یادگیری (ایزوله در سطح سازمان)."
      />

      {!aiEnabled ? (
        <div className="surface-card p-10 text-center max-w-xl mx-auto space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            این قابلیت در پلن «{me?.activeTenant?.plan?.nameFa}» غیرفعال است
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            بر اساس سیستم مرکزی Entitlements، دسترسی به درگاه هوش مصنوعی Paramis AI در پلن‌های حرفه‌ای (Professional) و سازمانی (Enterprise) فعال می‌شود.
          </p>
          <Link
            href="/app/billing"
            className="inline-flex items-center gap-2 tenant-bg text-white px-5 py-2.5 rounded-xl text-sm font-bold"
          >
            <Sparkles className="w-4 h-4" />
            <span>مشاهده و ارتقای پلن اشتراک</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 surface-card p-6 space-y-4">
            <ToastBanner message={error} type="error" onClose={() => setError(null)} />
            <form onSubmit={handleRun} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">حالت دستیار هوشمند</label>
                <div className="grid grid-cols-2 gap-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        mode === m.id
                          ? "tenant-soft tenant-border"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">دوره مرجع (محدود به سازمان شما)</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">موضوع یا پرسش آموزشی *</label>
                <textarea
                  required
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="مثلاً: طراحی سیستم RAG برای اسناد فارسی و جلوگیری از نشت داده بین سازمان‌ها"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full tenant-bg text-white py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{loading ? "در حال پردازش در AI Gateway..." : "اجرای درخواست هوشمند"}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 surface-card p-6 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-600" />
                <h3 className="text-sm font-extrabold text-slate-900">خروجی دستیار هوشمند</h3>
              </div>
              {provider && (
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700">
                  {provider}
                </span>
              )}
            </div>
            {output ? (
              <div className="text-sm text-slate-800 leading-8 whitespace-pre-line bg-slate-50 rounded-xl p-5 border border-slate-100 flex-1">
                {output}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-slate-400">
                <Sparkles className="w-10 h-10 mb-3 opacity-50" />
                <p className="text-sm font-medium text-slate-600">آماده تولید محتوا و پاسخ‌گویی آموزشی</p>
                <p className="text-xs mt-1 max-w-sm">
                  حالت مورد نظر و موضوع را انتخاب کنید تا سؤالات آزمون، خلاصه درس یا برنامه مطالعه تولید شود.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
