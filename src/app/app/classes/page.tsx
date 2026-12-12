"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar, GraduationCap, Plus, UserPlus, Users, X } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { EmptyState, LoadingGrid, SearchField, Modal, PageHeader, ToastBanner } from "@/components/ui";
import { formatNumber, TENANT_ROLE_LABELS } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface ClassItem {
  id: string;
  code: string;
  title: string;
  courseId: string;
  courseTitle: string;
  instructorName: string | null;
  capacity: number;
  scheduleLabel: string;
  termName: string;
  enrolledCount: number;
  roster: Array<{
    id: string;
    userId: string;
    fullName: string;
    email: string;
    role: string;
  }>;
}

export default function ClassesPage() {
  const { me } = useWorkspace();
  const canManage = hasPermission(me?.activeMembership?.role ?? "student", "classes:manage");

  const [classesList, setClassesList] = useState<ClassItem[]>([]);
  const [classQuery, setClassQuery] = useState("");
  const [coursesList, setCoursesList] = useState<Array<{ id: string; title: string; code: string }>>([]);
  const [members, setMembers] = useState<Array<{ id: string; fullName: string; email: string; role: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [rosterClass, setRosterClass] = useState<ClassItem | null>(null);
  const [enrollUserId, setEnrollUserId] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const [courseId, setCourseId] = useState("");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [capacity, setCapacity] = useState(50);
  const [scheduleLabel, setScheduleLabel] = useState("شنبه‌ها و دوشنبه‌ها ۱۸:۰۰ تا ۱۹:۳۰");
  const [instructorId, setInstructorId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, crRes] = await Promise.all([
        fetch("/api/v1/classes", { cache: "no-store" }),
        fetch("/api/v1/courses", { cache: "no-store" }),
      ]);
      if (cRes.ok) {
        const d = await cRes.json();
        setClassesList(d.classes ?? []);
        setMembers(d.members ?? []);
        setRosterClass((prev) =>
          prev ? (d.classes ?? []).find((x: ClassItem) => x.id === prev.id) ?? null : null
        );
      }
      if (crRes.ok) {
        const cd = await crRes.json();
        setCoursesList(cd.courses ?? []);
        if (cd.courses?.length) setCourseId((prev) => prev || cd.courses[0].id);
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
    const res = await fetch("/api/v1/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId,
        code,
        title,
        capacity: Number(capacity),
        scheduleLabel,
        instructorId: instructorId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ msg: data.error ?? "خطا در ایجاد کلاس", type: "error" });
      return;
    }
    setToast({ msg: "کلاس اجرایی جدید با موفقیت ایجاد شد.", type: "success" });
    setOpenCreate(false);
    setCode("");
    setTitle("");
    load();
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterClass || !enrollUserId) return;
    const res = await fetch(`/api/v1/classes/${rosterClass.id}/enrollments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: enrollUserId, role: "student" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ msg: data.error ?? "خطا در ثبت‌نام دانشجو", type: "error" });
      return;
    }
    setToast({ msg: "دانشجو در کلاس ثبت‌نام شد و اعلان ارسال گردید.", type: "success" });
    setEnrollUserId("");
    load();
  };

  const handleRemove = async (classId: string, userId: string) => {
    const res = await fetch(`/api/v1/classes/${classId}/enrollments?userId=${userId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setToast({ msg: "کاربر از لیست کلاس حذف شد.", type: "success" });
      load();
    }
  };

  const cq = classQuery.trim().toLowerCase();
  const visibleClasses = classesList.filter(
    (c) => !cq || `${c.title} ${c.code} ${c.courseTitle} ${c.instructorName ?? ""} ${c.termName}`.toLowerCase().includes(cq)
  );

  return (
    <div>
      <PageHeader
        title="کلاس‌های اجرایی و ثبت‌نام‌ها"
        subtitle="هر کلاس گروه مشخصی از دانشجویان با زمان‌بندی، ظرفیت (حداکثر ۵۰ نفر) و استاد اختصاصی است."
        actions={
          canManage && (
            <button
              onClick={() => setOpenCreate(true)}
              className="tenant-bg text-white px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ایجاد کلاس جدید</span>
            </button>
          )
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {loading ? (
        <LoadingGrid count={3} />
      ) : classesList.length === 0 ? (
        <EmptyState
          title="کلاسی برای نمایش وجود ندارد"
          description="در حال حاضر کلاس فعالی ثبت نشده یا شما در کلاسی ثبت‌نام نشده‌اید."
          icon={GraduationCap}
        />
      ) : (
        <>
        <SearchField value={classQuery} onChange={setClassQuery} placeholder="جست‌وجو در کلاس، دوره، مدرس یا ترم…" className="mb-5" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleClasses.length === 0 && <p className="md:col-span-2 py-12 text-center text-sm text-ink-3">کلاسی با این عبارت پیدا نشد.</p>}
          {visibleClasses.map((cls) => (
            <div key={cls.id} className="animate-rise surface-card p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]">
              <CapacityMeter enrolled={cls.enrolledCount} capacity={cls.capacity} />
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                    {cls.code}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">{cls.termName}</span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 mt-2.5">{cls.title}</h3>
                <p className="text-xs text-slate-500 mt-1">دوره مرتبط: {cls.courseTitle}</p>
                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                    <span>استاد: {cls.instructorName ?? "تعیین نشده"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{cls.scheduleLabel}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Users className="w-4 h-4 tenant-text" />
                  <span>
                    {formatNumber(cls.enrolledCount)} از {formatNumber(cls.capacity)} دانشجو
                  </span>
                </div>
                {canManage && (
                  <button
                    onClick={() => setRosterClass(cls)}
                    className="px-3 py-1.5 rounded-lg tenant-soft text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>مدیریت دانشجویان</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        </>
      )}

      {/* Create Class Modal */}
      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="ایجاد کلاس اجرایی جدید">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">دوره آموزشی مرتبط *</label>
            <select
              required
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {coursesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">کد کلاس *</label>
              <input
                required
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CLS-G3"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono text-left"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">عنوان کلاس *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: گروه صبح — ویژه دانشجویان"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">استاد کلاس</label>
              <select
                value={instructorId}
                onChange={(e) => setInstructorId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">انتخاب خودکار</option>
                {members
                  .filter((m) => ["instructor", "org_owner", "org_admin"].includes(m.role))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ظرفیت (حداکثر ۵۰ نفر)</label>
              <input
                type="number"
                min={1}
                max={50}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">زمان‌بندی هفتگی *</label>
            <input
              required
              value={scheduleLabel}
              onChange={(e) => setScheduleLabel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenCreate(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer"
            >
              انصراف
            </button>
            <button type="submit" className="tenant-bg text-white px-5 py-2 rounded-xl text-sm font-bold cursor-pointer">
              ایجاد کلاس
            </button>
          </div>
        </form>
      </Modal>

      {/* Roster Modal */}
      <Modal
        open={Boolean(rosterClass)}
        onClose={() => setRosterClass(null)}
        title={`دانشجویان کلاس: ${rosterClass?.title ?? ""}`}
        subtitle={`ظرفیت: ${formatNumber(rosterClass?.enrolledCount ?? 0)} از ${formatNumber(rosterClass?.capacity ?? 50)} نفر`}
      >
        {rosterClass && (
          <div className="space-y-4">
            <form onSubmit={handleEnroll} className="flex gap-2">
              <select
                value={enrollUserId}
                onChange={(e) => setEnrollUserId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">انتخاب کاربر از اعضای سازمان...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({TENANT_ROLE_LABELS[m.role] ?? m.role})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="tenant-bg text-white px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
              >
                ثبت‌نام در کلاس
              </button>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {rosterClass.roster.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 text-center">هنوز کاربری ثبت‌نام نشده است.</p>
              ) : (
                rosterClass.roster.map((r) => (
                  <div key={r.id} className="p-3 flex items-center justify-between text-xs bg-white">
                    <div>
                      <p className="font-bold text-slate-900">{r.fullName}</p>
                      <p className="text-slate-400 font-mono ltr-num text-end">{r.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {TENANT_ROLE_LABELS[r.role] ?? r.role}
                      </span>
                      <button
                        onClick={() => handleRemove(rosterClass.id, r.userId)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function CapacityMeter({ enrolled, capacity }: { enrolled: number; capacity: number }) {
  const pct = capacity > 0 ? Math.min(100, Math.round((enrolled / capacity) * 100)) : 0;
  const tone = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warning" : "bg-success";
  return (
    <div className="-mt-1 -mx-1 order-last">
      <div className="flex justify-between text-[11px] text-body-3 mb-1">
        <span>ظرفیت پرشده</span>
        <span className="font-bold text-ink tabular-nums">{formatNumber(enrolled)} / {formatNumber(capacity)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-track overflow-hidden"><div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
