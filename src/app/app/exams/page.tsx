"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlarmClock, CheckCircle2, CheckSquare, Clock, Plus, Trash2, WifiOff } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  SearchField,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCard,
  ToastBanner,
} from "@/components/ui";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

type QType = "mcq" | "true_false" | "fill_blank" | "descriptive";

interface QuestionItem {
  id: string;
  type: QType;
  prompt: string;
  options?: string[];
  points: number;
}

interface ExamItem {
  id: string;
  title: string;
  description: string;
  classTitle: string;
  durationMinutes: number;
  maxAttempts: number;
  maxScore: number;
  questionsCount: number;
  questionsJson: QuestionItem[];
  startsAt: string;
  endsAt: string;
  myAttempts: Array<{ id: string; score: number | null; status: string; feedback: string; submittedAt: string }>;
  attempts: Array<{ id: string; studentName: string; score: number | null; status: string; submittedAt: string }>;
}

interface Run {
  examId: string;
  title: string;
  attemptId: string;
  deadline: number; // epoch ms, from the server
  maxScore: number;
  questions: QuestionItem[];
}

const TYPE_LABEL: Record<QType, string> = {
  mcq: "چندگزینه‌ای",
  true_false: "صحیح / غلط",
  fill_blank: "جای خالی",
  descriptive: "تشریحی",
};

type DraftQuestion = { key: number; type: QType; prompt: string; options: string; correct: string; points: number };

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ExamsPage() {
  const { me } = useWorkspace();
  const role = me?.activeMembership?.role ?? "student";
  const canManage = hasPermission(role, "assessments:manage");

  const [exams, setExams] = useState<ExamItem[]>([]);
  const [examQuery, setExamQuery] = useState("");
  const [examTab, setExamTab] = useState<"all" | "live" | "upcoming" | "ended">("all");
  const [classesList, setClassesList] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);

  // runner
  const [run, setRun] = useState<Run | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [offline, setOffline] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAnswers = useRef<Record<string, string> | null>(null);
  const autoSubmitted = useRef(false);

  // create form
  const [openCreate, setOpenCreate] = useState(false);
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [maxAttempts, setMaxAttempts] = useState(2);
  const [startsAt, setStartsAt] = useState(() => toLocalInput(new Date()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(new Date(Date.now() + 7 * 86400_000)));
  const [draftQs, setDraftQs] = useState<DraftQuestion[]>([{ key: 1, type: "mcq", prompt: "", options: "", correct: "", points: 5 }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [eRes, cRes] = await Promise.all([
        fetch("/api/v1/exams", { cache: "no-store" }),
        canManage ? fetch("/api/v1/classes", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      if (!eRes.ok) throw new Error("دریافت فهرست آزمون‌ها ناموفق بود.");
      const d = await eRes.json();
      setExams(d.exams ?? []);
      if (cRes && cRes.ok) {
        const cd = await cRes.json();
        setClassesList(cd.classes ?? []);
        setClassId((prev) => prev || cd.classes?.[0]?.id || "");
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
    } finally {
      setLoading(false);
    }
  }, [canManage, setClassId]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  // connectivity indicator
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const t = setTimeout(() => setOffline(!navigator.onLine), 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // clock for the countdown (deferred first tick, then 1s interval — no synchronous state writes)
  useEffect(() => {
    if (!run) return;
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [run]);

  const remainingMs = run ? Math.max(0, run.deadline - now) : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const ss = String(remainingSec % 60).padStart(2, "0");

  /** Persist answers to the server. Failed saves are kept and retried on the next change or reconnect. */
  const persist = async (examId: string, payload: Record<string, string>) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/v1/exams/${examId}/attempt`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: payload }),
        });
        if (res.status === 410) {
          setSaveState("failed");
          setToast({ msg: "زمان آزمون به پایان رسید و پاسخ‌ها ثبت شد.", type: "info" });
          setRun(null);
          load();
          return;
        }
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setSaveState("failed");
          setToast({ msg: d.error ?? "ذخیره پاسخ‌ها ناموفق بود.", type: "error" });
          return;
        }
        pendingAnswers.current = null;
        setSaveState("saved");
      } catch {
        setSaveState("failed");
      }
  };

  const scheduleSave = (next: Record<string, string>) => {
    if (!run) return;
    pendingAnswers.current = next;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void persist(run.examId, next);
    }, 700);
  };

  // retry unsaved answers when connectivity returns
  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  });
  useEffect(() => {
    if (!run) return;
    const retry = () => {
      if (pendingAnswers.current) void persistRef.current(run.examId, pendingAnswers.current);
    };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [run]);

  const submitAttempt = async (auto: boolean) => {
    if (!run) return;
    setSubmitting(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      const res = await fetch(`/api/v1/exams/${run.examId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "ارسال آزمون ناموفق بود. پاسخ‌ها ذخیره شده‌اند؛ دوباره تلاش کنید.", type: "error" });
        return;
      }
      const score = d.attempt?.score;
      setToast({
        msg: auto
          ? `زمان آزمون تمام شد؛ پاسخ‌ها خودکار ثبت شد. نمره: ${formatNumber(score)} از ${formatNumber(run.maxScore)}`
          : d.attempt?.status === "graded"
          ? `آزمون ثبت شد. نمره شما: ${formatNumber(score)} از ${formatNumber(run.maxScore)}`
          : "آزمون ثبت شد. بخش تشریحی در انتظار بررسی استاد است.",
        type: "success",
      });
      setRun(null);
      setConfirmSubmit(false);
      load();
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور. اتصال را بررسی کنید و دوباره تلاش کنید.", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  // Keep the latest submit handler in a ref so the auto-submit effect has no stale closure.
  const submitRef = useRef(submitAttempt);
  useEffect(() => {
    submitRef.current = submitAttempt;
  });

  // auto-submit exactly once when the server-anchored deadline passes
  useEffect(() => {
    if (run && remainingMs === 0 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submitRef.current(true);
    }
  }, [remainingMs, run]);

  const startExam = async (exam: ExamItem) => {
    setStartingId(exam.id);
    try {
      const res = await fetch(`/api/v1/exams/${exam.id}/start`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "شروع آزمون ناموفق بود.", type: "error" });
        return;
      }
      autoSubmitted.current = false;
      pendingAnswers.current = null;
      setAnswers(d.answers ?? {});
      setRun({
        examId: exam.id,
        title: exam.title,
        attemptId: d.attemptId,
        deadline: new Date(d.deadline).getTime(),
        maxScore: exam.maxScore,
        questions: exam.questionsJson,
      });
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور.", type: "error" });
    } finally {
      setStartingId(null);
    }
  };

  const setAnswer = (qid: string, value: string) => {
    const next = { ...answers, [qid]: value };
    setAnswers(next);
    setSaveState("idle");
    scheduleSave(next);
  };

  /* ---------------- question builder ---------------- */

  const updateDraft = (key: number, patch: Partial<DraftQuestion>) =>
    setDraftQs((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const questions: Array<{ id: string; type: QType; prompt: string; options?: string[]; correctAnswer?: string; points: number }> = [];
    for (const [i, q] of draftQs.entries()) {
      if (q.prompt.trim().length < 3) {
        setFormError(`صورت سؤال ${formatNumber(i + 1)} حداقل ۳ کاراکتر باشد.`);
        return;
      }
      let options: string[] | undefined;
      if (q.type === "mcq") {
        options = q.options.split(",").map((s) => s.trim()).filter(Boolean);
        if (options.length < 2) {
          setFormError(`سؤال ${formatNumber(i + 1)} حداقل به دو گزینه نیاز دارد (با کاما جدا کنید).`);
          return;
        }
        if (!options.includes(q.correct.trim())) {
          setFormError(`پاسخ صحیح سؤال ${formatNumber(i + 1)} باید دقیقاً یکی از گزینه‌ها باشد.`);
          return;
        }
      }
      if (q.type === "true_false") {
        options = ["صحیح", "غلط"];
        if (!options.includes(q.correct.trim())) {
          setFormError(`پاسخ صحیح سؤال ${formatNumber(i + 1)} باید «صحیح» یا «غلط» باشد.`);
          return;
        }
      }
      if (q.type === "fill_blank" && !q.correct.trim()) {
        setFormError(`پاسخ صحیح جای خالی سؤال ${formatNumber(i + 1)} را وارد کنید.`);
        return;
      }
      questions.push({
        id: `q${q.key}-${Date.now()}`,
        type: q.type,
        prompt: q.prompt.trim(),
        options,
        correctAnswer: q.type === "descriptive" ? undefined : q.correct.trim(),
        points: Number(q.points) || 1,
      });
    }

    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setFormError("بازه زمانی آزمون نامعتبر است؛ پایان باید بعد از شروع باشد.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/v1/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          title,
          description,
          durationMinutes: Number(durationMinutes),
          maxAttempts: Number(maxAttempts),
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          questions,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFormError(d.error ?? "خطا در ایجاد آزمون");
        return;
      }
      setToast({ msg: "آزمون با سؤالات تعریف‌شده منتشر شد.", type: "success" });
      setOpenCreate(false);
      setTitle("");
      setDescription("");
      setDraftQs([{ key: Date.now(), type: "mcq", prompt: "", options: "", correct: "", points: 5 }]);
      load();
    } catch {
      setFormError("خطا در برقراری ارتباط با سرور.");
    } finally {
      setCreating(false);
    }
  };

  const answeredCount = run ? run.questions.filter((q) => (answers[q.id] ?? "").trim() !== "").length : 0;

  /* ---------------- runner (exam interface) ---------------- */
  if (run) {
    const low = remainingSec <= 300;
    return (
      <div className="space-y-5 max-w-3xl mx-auto">
        <div className="surface-card p-4 sm:p-5 sticky top-16 z-20 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-eyebrow">آزمون در حال انجام</p>
            <h1 className="text-base font-extrabold text-[#171A2B] truncate">{run.title}</h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div
              role="timer"
              aria-live="off"
              aria-label={`زمان باقی‌مانده ${mm} دقیقه و ${ss} ثانیه`}
              className={`inline-flex items-center gap-2 px-3.5 h-10 rounded-xl font-extrabold tabular-nums ltr-num ${
                low ? "bg-[#FDECEF] text-[#C3364A]" : "bg-[#EAF2FF] text-[#1E6FF1]"
              }`}
            >
              <AlarmClock className="w-4 h-4" aria-hidden="true" />
              {mm}:{ss}
            </div>
          </div>
        </div>

        {low && remainingSec > 0 && (
          <div role="alert" className="p-3.5 rounded-xl bg-[#FEF4E7] border border-[rgba(243,166,64,0.3)] text-sm font-bold text-[#B7791F]">
            کمتر از ۵ دقیقه به پایان زمان آزمون باقی مانده است.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#697087]">
          <span>
            پاسخ داده‌شده: <strong className="text-[#171A2B]">{formatNumber(answeredCount)}</strong> از{" "}
            {formatNumber(run.questions.length)}
          </span>
          <span
            role="status"
            className="inline-flex items-center gap-1.5 font-bold"
          >
            {offline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-[#E45565]" aria-hidden="true" />
                <span className="text-[#C3364A]">آفلاین — پاسخ‌ها موقتاً روی دستگاه ذخیره شده‌اند</span>
              </>
            ) : saveState === "saving" ? (
              <span>در حال ذخیره...</span>
            ) : saveState === "saved" ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#19A878]" aria-hidden="true" />
                <span className="text-[#0F7A58]">پاسخ‌ها ذخیره شد</span>
              </>
            ) : saveState === "failed" ? (
              <span className="text-[#C3364A]">ذخیره نشد؛ با تغییر بعدی یا اتصال مجدد دوباره تلاش می‌شود</span>
            ) : (
              <span>پاسخ‌ها به‌صورت خودکار ذخیره می‌شوند</span>
            )}
          </span>
        </div>

        <ol className="space-y-4">
          {run.questions.map((q, idx) => (
            <li key={q.id} className="surface-card p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-bold text-[#171A2B] leading-7">
                  <span className="text-[#1E6FF1] ms-1">{formatNumber(idx + 1)}.</span> {q.prompt}
                </p>
                <Badge variant="neutral" size="sm">
                  {formatNumber(q.points)} نمره
                </Badge>
              </div>

              {(q.type === "mcq" || q.type === "true_false") && q.options ? (
                <div role="radiogroup" aria-label={q.prompt} className="grid gap-2">
                  {q.options.map((opt) => {
                    const checked = answers[q.id] === opt;
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3 p-3.5 min-h-[48px] rounded-xl border cursor-pointer transition-colors ${
                          checked ? "border-[#1E6FF1] bg-[#EAF2FF]" : "border-[#E8EAF2] bg-white hover:border-[#D6DAE6]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={opt}
                          checked={checked}
                          onChange={() => setAnswer(q.id, opt)}
                          className="w-4 h-4 accent-[#1E6FF1]"
                        />
                        <span className="text-sm text-[#333A4F]">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              ) : q.type === "descriptive" ? (
                <textarea
                  aria-label={`پاسخ تشریحی: ${q.prompt}`}
                  rows={5}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswer(q.id, e.target.value.slice(0, 2000))}
                  placeholder="پاسخ خود را با جزئیات بنویسید..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8EAF2] bg-white text-sm leading-7 focus:outline-none focus:border-[#1E6FF1]"
                />
              ) : (
                <Input
                  aria-label={`پاسخ: ${q.prompt}`}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswer(q.id, e.target.value.slice(0, 200))}
                  placeholder="پاسخ را وارد کنید"
                />
              )}
            </li>
          ))}
        </ol>

        <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sticky bottom-20 lg:bottom-4">
          <p className="text-xs text-[#697087]">
            پس از ارسال نهایی امکان تغییر پاسخ‌ها وجود ندارد.
          </p>
          <Button variant="primary" onClick={() => setConfirmSubmit(true)} disabled={submitting} icon={CheckSquare}>
            ارسال نهایی آزمون
          </Button>
        </div>

        <ConfirmDialog
          open={confirmSubmit}
          onClose={() => setConfirmSubmit(false)}
          onConfirm={() => submitAttempt(false)}
          loading={submitting}
          title="ارسال نهایی آزمون"
          description={`${formatNumber(answeredCount)} از ${formatNumber(run.questions.length)} سؤال پاسخ داده شده است. بعد از ارسال، پاسخ‌ها قابل تغییر نیستند. ادامه می‌دهید؟`}
          confirmLabel="ارسال نهایی"
          danger={false}
        />
      </div>
    );
  }

  /* ---------------- list ---------------- */
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ارزیابی"
        title="آزمون‌ها"
        subtitle="آزمون‌ها با زمان‌بندی مشخص برگزار می‌شوند؛ زمان هر آزمون از سمت سرور کنترل می‌شود."
        actions={
          canManage && (
            <Button variant="primary" icon={Plus} onClick={() => setOpenCreate(true)}>
              ساخت آزمون جدید
            </Button>
          )
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {loadError ? (
        <ErrorState description={loadError} onRetry={load} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : exams.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="آزمونی تعریف نشده است"
          description={canManage ? "آزمون جدیدی بسازید و سؤالات را تعریف کنید." : "هنوز آزمونی برای کلاس‌های شما منتشر نشده است."}
          action={canManage ? <Button variant="primary" icon={Plus} onClick={() => setOpenCreate(true)}>ساخت آزمون</Button> : undefined}
        />
      ) : (
        <>
        <ExamFilters query={examQuery} onQuery={setExamQuery} tab={examTab} onTab={setExamTab} exams={exams} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filterExams(exams, examQuery, examTab).length === 0 && (
            <p className="md:col-span-2 py-12 text-center text-sm text-ink-3">آزمونی با این فیلتر پیدا نشد.</p>
          )}
          {filterExams(exams, examQuery, examTab).map((ex) => {
            const used = ex.myAttempts.filter((a) => a.status !== "in_progress").length;
            const open = ex.myAttempts.some((a) => a.status === "in_progress");
            const best = ex.myAttempts.reduce<number | null>(
              (acc, a) => (a.score !== null && (acc === null || a.score > acc) ? a.score : acc),
              null
            );
            const windowOpen = new Date(ex.startsAt) <= new Date() && new Date() <= new Date(ex.endsAt);
            return (
              <article key={ex.id} className="animate-rise surface-card p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]" data-interactive="true">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral" size="sm">{ex.classTitle}</Badge>
                    <Badge variant={windowOpen ? "success" : "warning"} size="sm" dot>
                      {windowOpen ? "در بازه برگزاری" : "خارج از بازه"}
                    </Badge>
                  </div>
                  <h3 className="text-base font-extrabold text-[#171A2B]">{ex.title}</h3>
                  {ex.description && <p className="text-xs text-[#525B75] leading-6">{ex.description}</p>}
                  <p className="text-xs text-[#697087] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {formatJalaliDate(ex.startsAt, { withTime: true })} تا {formatJalaliDate(ex.endsAt, { withTime: true })}
                  </p>
                  <p className="text-xs text-[#697087]">
                    {formatNumber(ex.questionsCount)} سؤال · {formatNumber(ex.durationMinutes)} دقیقه · {formatNumber(ex.maxScore)} نمره
                  </p>
                  {!canManage && best !== null && (
                    <p className="text-xs font-bold text-[#0F7A58]">
                      بهترین نمره: {formatNumber(best)} از {formatNumber(ex.maxScore)} ({formatNumber(used)} از {formatNumber(ex.maxAttempts)} تلاش)
                    </p>
                  )}
                  {!canManage && ex.myAttempts.some((a) => a.feedback) && (
                    <p className="text-[11px] text-[#525B75] leading-6 border-s-2 ps-3 border-[#E8EAF2]">
                      {ex.myAttempts.find((a) => a.feedback)?.feedback}
                    </p>
                  )}
                  {canManage && ex.attempts.length > 0 && (
                    <ul className="pt-2 border-t border-[#F0F2F8] space-y-1">
                      {ex.attempts.slice(0, 4).map((at) => (
                        <li key={at.id} className="flex justify-between text-xs text-[#333A4F]">
                          <span>{at.studentName}</span>
                          <span className="font-bold tabular-nums">
                            {at.score !== null ? `${formatNumber(at.score)} / ${formatNumber(ex.maxScore)}` : "در انتظار بررسی"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {!canManage && (
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F0F2F8]">
                    <span className="text-xs text-[#697087]">
                      {open ? "آزمون شما در حال انجام است" : `${formatNumber(Math.max(0, ex.maxAttempts - used))} تلاش باقی‌مانده`}
                    </span>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={CheckSquare}
                      loading={startingId === ex.id}
                      disabled={!windowOpen || (!open && used >= ex.maxAttempts)}
                      onClick={() => startExam(ex)}
                    >
                      {open ? "ادامه آزمون" : "شروع آزمون"}
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        </>
      )}

      {/* Builder */}
      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="ساخت آزمون و تعریف سؤال‌ها" maxWidth="max-w-2xl" subtitle="سؤالات را به ترتیب اضافه کنید؛ گزینه‌ها را با کاما جدا کنید.">
        <form onSubmit={handleCreate} className="space-y-5">
          {formError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEF] border border-[rgba(228,85,101,0.22)] text-xs font-medium text-[#C3364A]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="کلاس" required htmlFor="ex-class">
              <Select id="ex-class" required value={classId} onChange={(e) => setClassId(e.target.value)}>
                {classesList.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </Select>
            </Field>
            <Field label="عنوان آزمون" required htmlFor="ex-title">
              <Input id="ex-title" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="شروع بازه برگزاری" required htmlFor="ex-start">
              <Input id="ex-start" type="datetime-local" dir="ltr" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="text-xs" />
            </Field>
            <Field label="پایان بازه برگزاری" required htmlFor="ex-end">
              <Input id="ex-end" type="datetime-local" dir="ltr" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="text-xs" />
            </Field>
            <Field label="مدت آزمون (دقیقه)" htmlFor="ex-dur">
              <Input id="ex-dur" type="number" min={5} max={240} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="tabular-nums" />
            </Field>
            <Field label="حداکثر تعداد تلاش" htmlFor="ex-att">
              <Input id="ex-att" type="number" min={1} max={10} value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value))} className="tabular-nums" />
            </Field>
          </div>

          <div className="space-y-3">
            {draftQs.map((q, i) => (
              <fieldset key={q.key} className="p-4 rounded-xl border border-[#E8EAF2] bg-[#FBFBFE] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <legend className="text-xs font-extrabold text-[#171A2B]">سؤال {formatNumber(i + 1)}</legend>
                  {draftQs.length > 1 && (
                    <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setDraftQs((qs) => qs.filter((x) => x.key !== q.key))}>
                      حذف
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select aria-label="نوع سؤال" value={q.type} onChange={(e) => updateDraft(q.key, { type: e.target.value as QType })}>
                    {(Object.keys(TYPE_LABEL) as QType[]).map((t) => (
                      <option key={t} value={t}>{TYPE_LABEL[t]}</option>
                    ))}
                  </Select>
                  <Input aria-label="امتیاز سؤال" type="number" min={1} max={100} value={q.points} onChange={(e) => updateDraft(q.key, { points: Number(e.target.value) })} className="tabular-nums" />
                </div>
                <Input aria-label="صورت سؤال" required value={q.prompt} onChange={(e) => updateDraft(q.key, { prompt: e.target.value })} placeholder="متن سؤال" />
                {q.type === "mcq" && (
                  <Input aria-label="گزینه‌ها" value={q.options} onChange={(e) => updateDraft(q.key, { options: e.target.value })} placeholder="گزینه ۱, گزینه ۲, گزینه ۳" />
                )}
                {q.type === "mcq" && (
                  <Input aria-label="پاسخ صحیح" value={q.correct} onChange={(e) => updateDraft(q.key, { correct: e.target.value })} placeholder="پاسخ صحیح (دقیقاً یکی از گزینه‌ها)" />
                )}
                {q.type === "true_false" && (
                  <Select aria-label="پاسخ صحیح" value={q.correct} onChange={(e) => updateDraft(q.key, { correct: e.target.value })}>
                    <option value="">انتخاب پاسخ صحیح</option>
                    <option value="صحیح">صحیح</option>
                    <option value="غلط">غلط</option>
                  </Select>
                )}
                {q.type === "fill_blank" && (
                  <Input aria-label="پاسخ جای خالی" value={q.correct} onChange={(e) => updateDraft(q.key, { correct: e.target.value })} placeholder="پاسخ صحیح جای خالی" />
                )}
                {q.type === "descriptive" && (
                  <p className="text-[11px] text-[#697087]">پاسخ تشریحی توسط استاد بررسی و نمره‌دهی می‌شود.</p>
                )}
              </fieldset>
            ))}
            <Button
              variant="outline"
              icon={Plus}
              onClick={() => setDraftQs((qs) => [...qs, { key: Date.now(), type: "mcq", prompt: "", options: "", correct: "", points: 5 }])}
            >
              افزودن سؤال
            </Button>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setOpenCreate(false)} disabled={creating}>انصراف</Button>
            <Button type="submit" variant="primary" loading={creating}>انتشار آزمون</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

type ExamTab = "all" | "live" | "upcoming" | "ended";

function examPhase(ex: ExamItem): Exclude<ExamTab, "all"> {
  const now = Date.now();
  if (now < new Date(ex.startsAt).getTime()) return "upcoming";
  if (now > new Date(ex.endsAt).getTime()) return "ended";
  return "live";
}

function filterExams(exams: ExamItem[], query: string, tab: ExamTab) {
  const q = query.trim().toLowerCase();
  return exams.filter(
    (ex) => (tab === "all" || examPhase(ex) === tab) && (!q || `${ex.title} ${ex.classTitle}`.toLowerCase().includes(q))
  );
}

function ExamFilters({ query, onQuery, tab, onTab, exams }: {
  query: string; onQuery: (v: string) => void; tab: ExamTab; onTab: (t: ExamTab) => void; exams: ExamItem[];
}) {
  const tabs: Array<[ExamTab, string]> = [["all", "همه"], ["live", "در حال برگزاری"], ["upcoming", "پیش‌رو"], ["ended", "پایان‌یافته"]];
  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
      <SearchField value={query} onChange={onQuery} placeholder="جست‌وجو در آزمون‌ها…" className="flex-1 min-w-0" />
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 lg:pb-0">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" onClick={() => onTab(id)}
            className={`shrink-0 h-10 px-4 rounded-full text-[13px] font-bold border transition-colors ${tab === id ? "bg-primary text-white border-primary" : "bg-surface text-body-2 border-line hover:bg-fill"}`}>
            {label} <span className="opacity-70 tabular-nums">{formatNumber(id === "all" ? exams.length : exams.filter((e) => examPhase(e) === id).length)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
