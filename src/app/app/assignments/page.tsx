"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, FileText, Plus, Send } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { AssignmentToolbar, DeadlineChip, deadlineInfo, type AssignmentTab } from "@/components/assignments/AssignmentToolbar";
import { EmptyState, LoadingGrid, Modal, PageHeader, ToastBanner } from "@/components/ui";
import { formatJalaliDate, formatNumber, toFaDigits } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface SubmissionItem {
  id: string;
  studentName: string;
  answerText: string;
  attachmentName: string | null;
  score: number | null;
  feedback: string;
  status: string;
  submittedAt: string;
}

interface AssignmentItem {
  id: string;
  classId: string;
  classTitle: string;
  title: string;
  description: string;
  dueAt: string;
  maxScore: number;
  weightPercent: number;
  allowResubmission: boolean;
  submissionsCount: number;
  pendingGradeCount: number;
  mySubmission: SubmissionItem | null;
  submissions: SubmissionItem[];
}

export default function AssignmentsPage() {
  const { me } = useWorkspace();
  const role = me?.activeMembership?.role ?? "student";
  const canManage = hasPermission(role, "assessments:manage");
  const canGrade = hasPermission(role, "assessments:grade");

  const [list, setList] = useState<AssignmentItem[]>([]);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<AssignmentTab>("all");
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setNow(Date.now()), 0);
    const i = setInterval(() => setNow(Date.now()), 60_000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, []);
  const [classesList, setClassesList] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [submittingFor, setSubmittingFor] = useState<AssignmentItem | null>(null);
  const [gradingFor, setGradingFor] = useState<AssignmentItem | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Create fields
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueAt, setDueAt] = useState(() => new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 16));
  const [maxScore, setMaxScore] = useState(20);

  // Student submit fields
  const [answerText, setAnswerText] = useState("");
  const [submitFile, setSubmitFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);

  // Grade drafts
  const [gradeScores, setGradeScores] = useState<Record<string, string>>({});
  const [gradeFeedbacks, setGradeFeedbacks] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([
        fetch("/api/v1/assignments", { cache: "no-store" }),
        canManage ? fetch("/api/v1/classes", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      if (aRes.ok) {
        const d = await aRes.json();
        setList(d.assignments ?? []);
        setGradingFor((prev) =>
          prev ? (d.assignments ?? []).find((x: AssignmentItem) => x.id === prev.id) ?? null : null
        );
      }
      if (cRes && cRes.ok) {
        const cd = await cRes.json();
        setClassesList(cd.classes ?? []);
        if (cd.classes?.length) setClassId((prev) => prev || cd.classes[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classId,
        title,
        description,
        dueAt: new Date(dueAt).toISOString(),
        maxScore: Number(maxScore),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ msg: d.error ?? "خطا در ایجاد تکلیف", type: "error" });
      return;
    }
    setToast({ msg: "تکلیف جدید منتشر و برای دانشجویان اعلان ارسال شد.", type: "success" });
    setOpenCreate(false);
    setTitle("");
    setDescription("");
    load();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingFor || uploadBusy) return;
    setUploadBusy(true);
    try {
      // 1) Upload the file (validated server-side: size, magic-byte type, tenant-private storage)
      let fileId: string | null = null;
      if (submitFile) {
        const form = new FormData();
        form.append("file", submitFile);
        form.append("purpose", "submission");
        const up = await fetch("/api/v1/files", { method: "POST", body: form });
        const upData = await up.json();
        if (!up.ok) {
          setToast({ msg: upData.error ?? "بارگذاری فایل ناموفق بود.", type: "error" });
          return;
        }
        fileId = upData.file.id;
      }
      // 2) Submit the answer, linking the uploaded file
      const res = await fetch(`/api/v1/assignments/${submittingFor.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerText, fileId }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در ارسال پاسخ. پاسخ شما ثبت نشد.", type: "error" });
        return;
      }
      setToast({ msg: "پاسخ تکلیف با موفقیت ثبت شد.", type: "success" });
      setSubmittingFor(null);
      setAnswerText("");
      setSubmitFile(null);
      load();
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور. پاسخ شما ثبت نشد؛ دوباره تلاش کنید.", type: "error" });
    } finally {
      setUploadBusy(false);
    }
  };

  const handleGrade = async (assignmentId: string, sub: SubmissionItem) => {
    const rawScore = gradeScores[sub.id] ?? (sub.score !== null ? String(sub.score) : "18");
    const feedback = gradeFeedbacks[sub.id] ?? sub.feedback ?? "";
    const res = await fetch(`/api/v1/assignments/${assignmentId}/grade`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId: sub.id, score: Number(rawScore), feedback }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ msg: d.error ?? "خطا در ثبت نمره", type: "error" });
      return;
    }
    setToast({ msg: `نمره ${sub.studentName} با موفقیت ثبت شد.`, type: "success" });
    load();
  };

  const matches = (a: AssignmentItem, t: AssignmentTab) => {
    if (t === "all" || now === null) return true;
    const d = deadlineInfo(a.dueAt, now);
    if (t === "open") return !d.overdue;
    if (t === "soon") return d.soon;
    if (t === "overdue") return d.overdue;
    return canGrade ? a.pendingGradeCount > 0 : Boolean(a.mySubmission);
  };
  const q = query.trim().toLowerCase();
  const searched = list.filter((a) => !q || `${a.title} ${a.classTitle} ${a.description}`.toLowerCase().includes(q));
  const counts = Object.fromEntries(
    (["all", "open", "soon", "overdue", "done"] as AssignmentTab[]).map((t) => [t, searched.filter((a) => matches(a, t)).length])
  ) as Record<AssignmentTab, number>;
  const filtered = searched.filter((a) => matches(a, tab));

  return (
    <div>
      <PageHeader
        title="تکالیف و پروژه‌های عملی"
        subtitle="تعریف تکلیف با مهلت مشخص، ارسال پاسخ متنی و پیوست، تصحیح و بازخورد مستقیم استاد."
        actions={
          canManage && (
            <button
              onClick={() => setOpenCreate(true)}
              className="tenant-bg text-white px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>تعریف تکلیف جدید</span>
            </button>
          )
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {loading ? (
        <LoadingGrid count={3} />
      ) : list.length === 0 ? (
        <EmptyState title="تکلیفی تعریف نشده است" description="تمرین‌ها و پروژه‌های کلاس‌ها در این بخش قرار می‌گیرند." icon={FileText} />
      ) : (
        <>
        <AssignmentToolbar query={query} onQuery={setQuery} tab={tab} onTab={setTab} counts={counts} canGrade={canGrade} />
        {filtered.length === 0 && <EmptyState title="موردی پیدا نشد" description="فیلتر یا عبارت جست‌وجو را تغییر دهید." icon={FileText} />}
        <div className="space-y-4">
          {filtered.map((a) => (
            <div key={a.id} className="animate-rise surface-card p-5 transition-shadow hover:shadow-[var(--shadow-md)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                    {a.classTitle}
                  </span>
                  <span className="text-[11px] font-bold tenant-text">
                    نمره کل: {formatNumber(a.maxScore)} (وزن {formatNumber(a.weightPercent)}٪)
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{a.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{a.description}</p>
                <p className="text-xs text-slate-500 inline-flex items-center gap-1 pt-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  مهلت ارسال: {formatJalaliDate(a.dueAt, { withTime: true })}
                  <span className="ms-2"><DeadlineChip dueAt={a.dueAt} now={now} /></span>
                </p>

                {!canGrade && a.mySubmission && (
                  <div className="mt-2 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1">
                    <div className="flex items-center gap-2 font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {a.mySubmission.status === "graded"
                          ? `تصحیح شده — نمره شما: ${toFaDigits(a.mySubmission.score)} از ${formatNumber(a.maxScore)}`
                          : "پاسخ شما ارسال شده و در انتظار تصحیح استاد است."}
                      </span>
                    </div>
                    {a.mySubmission.feedback && (
                      <p className="text-emerald-900">بازخورد استاد: {a.mySubmission.feedback}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canGrade ? (
                  <button
                    onClick={() => setGradingFor(a)}
                    className="px-4 py-2.5 rounded-xl tenant-soft text-xs font-bold cursor-pointer"
                  >
                    مشاهده پاسخ‌ها ({formatNumber(a.submissionsCount)})
                    {a.pendingGradeCount > 0 && ` · ${formatNumber(a.pendingGradeCount)} در انتظار`}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setSubmittingFor(a);
                      setAnswerText(a.mySubmission?.answerText ?? "");

                    }}
                    className="tenant-bg text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{a.mySubmission ? "ارسال مجدد پاسخ" : "ارسال پاسخ تکلیف"}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        </>
      )}

      {/* Create Assignment Modal */}
      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="تعریف تکلیف جدید">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">کلاس *</label>
            <select
              required
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {classesList.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان تکلیف *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">شرح کامل تکلیف</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">مهلت ارسال</label>
              <input
                type="datetime-local"
                dir="ltr"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">حداکثر نمره</label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenCreate(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer">انصراف</button>
            <button type="submit" className="tenant-bg text-white px-5 py-2 rounded-xl text-sm font-bold cursor-pointer">انتشار تکلیف</button>
          </div>
        </form>
      </Modal>

      {/* Student Submit Modal */}
      <Modal
        open={Boolean(submittingFor)}
        onClose={() => setSubmittingFor(null)}
        title={`ارسال پاسخ: ${submittingFor?.title ?? ""}`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">متن پاسخ / گزارش *</label>
            <textarea
              required
              rows={5}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="پاسخ کامل یا لینک مخزن و توضیحات را بنویسید..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="sub-file">
              فایل پیوست (اختیاری — PDF، PPTX، DOCX، ZIP یا تصویر تا ۲۵ مگابایت)
            </label>
            <input
              id="sub-file"
              type="file"
              accept=".pdf,.pptx,.docx,.zip,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setSubmitFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:me-3 file:px-3 file:h-9 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-bold file:cursor-pointer"
            />
            {submitFile && <p className="text-[11px] text-slate-500 mt-1.5">{submitFile.name}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubmittingFor(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer">انصراف</button>
            <button type="submit" className="tenant-bg text-white px-5 py-2 rounded-xl text-sm font-bold cursor-pointer">ثبت و ارسال پاسخ</button>
          </div>
        </form>
      </Modal>

      {/* Instructor Grading Modal */}
      <Modal
        open={Boolean(gradingFor)}
        onClose={() => setGradingFor(null)}
        title={`تصحیح پاسخ‌ها — ${gradingFor?.title ?? ""}`}
        subtitle={`سقف نمره: ${formatNumber(gradingFor?.maxScore ?? 20)}`}
        maxWidth="max-w-2xl"
      >
        {gradingFor && (
          <div className="space-y-4">
            {gradingFor.submissions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">هنوز پاسخی برای این تکلیف ارسال نشده است.</p>
            ) : (
              gradingFor.submissions.map((sub) => (
                <div key={sub.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{sub.studentName}</span>
                    <span className="text-slate-500">
                      {sub.attachmentName ? `فایل: ${sub.attachmentName}` : "پاسخ متنی"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-100 leading-relaxed">
                    {sub.answerText}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={gradingFor.maxScore}
                      value={gradeScores[sub.id] ?? (sub.score !== null ? String(sub.score) : "")}
                      onChange={(e) => setGradeScores((p) => ({ ...p, [sub.id]: e.target.value }))}
                      placeholder={`نمره از ${gradingFor.maxScore}`}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <input
                      value={gradeFeedbacks[sub.id] ?? sub.feedback}
                      onChange={(e) => setGradeFeedbacks((p) => ({ ...p, [sub.id]: e.target.value }))}
                      placeholder="بازخورد استاد..."
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                      onClick={() => handleGrade(gradingFor.id, sub)}
                      className="tenant-bg text-white rounded-lg text-xs font-bold py-2 cursor-pointer"
                    >
                      ثبت نمره
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
