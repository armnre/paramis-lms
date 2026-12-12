"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Layers, Plus, Trash2 } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { ConfirmDialog, EmptyState, LoadingGrid, Modal, PageHeader, ToastBanner } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface CourseItem {
  id: string;
  code: string;
  title: string;
  description: string;
  coverImage: string;
  status: string;
  prerequisites: string;
  progressPercent: number;
  instructorName: string | null;
  departmentName: string | null;
  classesCount: number;
  syllabusJson: Array<{ order: number; title: string; topics: string[]; durationHours: number }>;
}

export default function CoursesPage() {
  const { me } = useWorkspace();
  const canManage = hasPermission(me?.activeMembership?.role ?? "student", "courses:manage");

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [instructors, setInstructors] = useState<Array<{ id: string; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<CourseItem | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prerequisites, setPrerequisites] = useState("");
  const [coverImage, setCoverImage] = useState("/images/course-ai.jpg");
  const [leadInstructorId, setLeadInstructorId] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/courses", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setCourses(d.courses ?? []);
        setInstructors(d.instructors ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/v1/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          title,
          description,
          prerequisites,
          coverImage,
          leadInstructorId: leadInstructorId || null,
          status: "published",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ msg: data.error ?? "خطا در ایجاد دوره", type: "error" });
        return;
      }
      setToast({ msg: "دوره آموزشی با موفقیت ایجاد و منتشر شد.", type: "success" });
      setOpenCreate(false);
      setCode("");
      setTitle("");
      setDescription("");
      setPrerequisites("");
      load();
    } finally {
      setSaving(false);
    }
  };

  const [confirmDelete, setConfirmDelete] = useState<CourseItem | null>(null);

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/courses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ msg: "دوره به‌صورت نرم (Soft Delete) آرشیو و حذف شد.", type: "success" });
      setConfirmDelete(null);
      load();
    }
  };

  return (
    <div>
      <PageHeader
        title="مدیریت دوره‌های آموزشی"
        subtitle="دوره نمایانگر محتوا و سرفصل آموزشی است؛ هر دوره می‌تواند چندین کلاس اجرایی مستقل داشته باشد."
        actions={
          canManage && (
            <button
              onClick={() => setOpenCreate(true)}
              className="tenant-bg text-white px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ایجاد دوره جدید</span>
            </button>
          )
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {loading ? (
        <LoadingGrid count={3} />
      ) : courses.length === 0 ? (
        <EmptyState
          title="هنوز دوره‌ای تعریف نشده است"
          description="اولین دوره آموزشی سازمان خود را ایجاد کنید تا بتوانید کلاس‌های اجرایی و جلسات زنده را به آن متصل نمایید."
          icon={BookOpen}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((c) => (
            <div key={c.id} className="surface-card overflow-hidden flex flex-col">
              <div className="relative h-40 overflow-hidden">
                <img src={c.coverImage} alt={c.title} className="w-full h-full object-cover" />
                <span className="absolute top-3 start-3 px-2.5 py-1 rounded-lg bg-white/95 text-slate-800 text-[11px] font-mono font-bold shadow-sm">
                  {c.code}
                </span>
                <span className="absolute top-3 end-3 px-2.5 py-1 rounded-full bg-emerald-600/95 text-white text-[10px] font-bold">
                  {c.status === "published" ? "منتشرشده" : c.status === "draft" ? "پیش‌نویس" : "آرشیو"}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{c.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    مدرس اصلی: <strong className="text-slate-700">{c.instructorName ?? "تعیین نشده"}</strong>
                  </p>
                  <p className="text-xs text-slate-600 mt-2.5 leading-relaxed line-clamp-2">
                    {c.description}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>پیشرفت کل دوره</span>
                      <span className="font-bold text-slate-800">{formatNumber(c.progressPercent)}٪</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full tenant-bg rounded-full" style={{ width: `${c.progressPercent}%` }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Layers className="w-3.5 h-3.5" />
                      {formatNumber(c.classesCount)} کلاس اجرایی
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setSelectedCourse(c)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer"
                      >
                        سرفصل‌ها
                      </button>
                      {canManage && (
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="آرشیو دوره"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Syllabus Modal */}
      <Modal
        open={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title ?? ""}
        subtitle={selectedCourse ? `کد دوره: ${selectedCourse.code} · پیش‌نیاز: ${selectedCourse.prerequisites || "ندارد"}` : ""}
      >
        {selectedCourse && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed">{selectedCourse.description}</p>
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-500">سرفصل‌ها و ماژول‌های آموزشی</h4>
              {selectedCourse.syllabusJson.map((m) => (
                <div key={m.order} className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-900">
                      فصل {formatNumber(m.order)}: {m.title}
                    </p>
                    <span className="text-xs text-slate-500">{formatNumber(m.durationHours)} ساعت</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {m.topics.map((tp) => (
                      <span
                        key={tp}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700"
                      >
                        {tp}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Create Course Modal */}
      <Modal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="ایجاد دوره آموزشی جدید"
        subtitle="دوره جدید به‌صورت ایزوله در فضای کاری سازمان جاری ثبت می‌شود."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">کد دوره *</label>
              <input
                required
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="AI-202"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono text-left"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">عنوان دوره *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: پردازش تصویر و بینایی ماشین"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">توضیحات دوره</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اهداف یادگیری، مخاطبان و خروجی‌های دوره..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">مدرس اصلی</label>
              <select
                value={leadInstructorId}
                onChange={(e) => setLeadInstructorId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">انتخاب خودکار (خودم)</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">تصویر کاور</label>
              <select
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="/images/course-ai.jpg">کاور هوش مصنوعی و داده</option>
                <option value="/images/course-web.jpg">کاور مهندسی نرم‌افزار و وب</option>
                <option value="/images/course-business.jpg">کاور مدیریت و آموزش سازمانی</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">پیش‌نیازها</label>
            <input
              value={prerequisites}
              onChange={(e) => setPrerequisites(e.target.value)}
              placeholder="مثلاً: آشنایی با برنامه‌نویسی پایتون"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenCreate(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={saving}
              className="tenant-bg text-white px-5 py-2 rounded-xl text-sm font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? "در حال ذخیره..." : "ثبت و انتشار دوره"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)}
        title="آرشیو دوره آموزشی"
        description={`دوره «${confirmDelete?.title ?? ""}» به‌صورت نرم آرشیو می‌شود و دیگر برای دانشجویان قابل مشاهده نخواهد بود. این عمل قابل بازگشت نیست.`}
        confirmLabel="آرشیو دوره"
      />
    </div>
  );
}
