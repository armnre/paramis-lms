"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckSquare,
  FileText,
  GraduationCap,
  Megaphone,
  Plus,
  Radio,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  ProgressBar,
  SectionHeader,
  SkeletonCard,
  StatusBadge,
  ToastBanner,
} from "@/components/ui";
import { useWorkspace } from "@/components/AppShell";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { useDashboard, useSmartJoin } from "./useDashboard";

export function InstructorDashboard() {
  const { me, refreshMe } = useWorkspace();
  const recordingFlag = me?.features?.recording === true;
  const { data, loading, error, retry, refresh } = useDashboard(me?.activeTenant?.id);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { join, joiningId } = useSmartJoin((m) => setToast({ msg: m, type: "error" }));

  const handleStart = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}/start`, { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        setToast({ msg: payload.error ?? "خطا در شروع جلسه", type: "error" });
        return;
      }
      setToast({ msg: "جلسه زنده آغاز شد. یک اتاق از ظرفیت پلتفرم رزرو گردید.", type: "success" });
      await Promise.all([refresh(), refreshMe()]);
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور", type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="surface-card p-8">
          <div className="skeleton h-6 w-48" />
          <div className="skeleton h-3 w-80 mt-3" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) return <ErrorState onRetry={retry} />;

  const startableSessions = data.upcomingSessions.filter(() => true);

  return (
    <div className="space-y-6">
      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      <PageHeaderInstructor name={me?.user.fullName ?? ""} planName={me?.activeTenant?.plan.nameFa} />

      {/* Teaching ops KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "کلاس‌های اجرایی فعال",
            value: data.kpis.classesCount,
            hint: `در ${formatNumber(data.kpis.coursesCount)} دوره آموزشی`,
            icon: GraduationCap,
            tone: "#2F5BEA",
            bg: "var(--color-primary-soft)",
            href: "/app/classes",
          },
          {
            label: "پاسخ‌های در انتظار تصحیح",
            value: data.kpis.pendingToGrade,
            hint: "تکالیف ارسال‌شده دانشجویان",
            icon: FileText,
            tone: "#F3A640",
            bg: "var(--color-warning-soft)",
            href: "/app/assignments",
          },
          {
            label: "جلسات زنده سازمان",
            value: data.kpis.tenantLiveSessions,
            hint: `ظرفیت آزاد پلتفرم: ${formatNumber(data.platformCapacity.remainingRooms)} اتاق`,
            icon: Radio,
            tone: "#19A878",
            bg: "var(--color-success-soft)",
            href: "/app/sessions",
          },
          {
            label: "میانگین حضور کلاس‌ها",
            value: `${formatNumber(data.kpis.avgAttendance)}٪`,
            hint: recordingFlag
              ? `${formatNumber(data.kpis.recordingsCount)} ضبط در آرشیو`
              : "نرخ حضور و غیاب جلسات آنلاین",
            icon: UserCheck,
            tone: "#0EA5E9",
            bg: "var(--color-accent-soft)",
            href: "/app/attendance",
          },
        ].map((stat) => (
          <Link key={stat.label} href={stat.href} className="surface-card p-4 sm:p-5" data-interactive="true">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-bold text-ink-2 leading-5">{stat.label}</p>
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: stat.bg, color: stat.tone }}
              >
                <stat.icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
            </div>
            <p className="text-[22px] font-extrabold text-ink mt-2 tabular-nums">
              {typeof stat.value === "number" ? formatNumber(stat.value) : stat.value}
            </p>
            <p className="text-[11px] text-ink-3 mt-1">{stat.hint}</p>
          </Link>
        ))}
      </section>

      {/* Quick actions — repeated teaching ops with minimal clicks */}
      <section className="surface-card p-5">
        <SectionHeader
          title="عملیات سریع"
          description="پرکاربردترین ابزارهای تدریس، در دسترس با یک کلیک"
          icon={Plus}
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "زمان‌بندی جلسه جدید", href: "/app/sessions", icon: Radio, tone: "#2F5BEA" },
            { label: "تعریف تکلیف", href: "/app/assignments", icon: FileText, tone: "#F3A640" },
            { label: "ساخت آزمون", href: "/app/exams", icon: CheckSquare, tone: "#0EA5E9" },
            { label: "ارسال اطلاعیه", href: "/app/notifications", icon: Megaphone, tone: "#19A878" },
          ].map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className="flex flex-col items-center gap-2.5 p-4 rounded-xl border border-line bg-surface hover:border-[rgba(30, 111, 241,0.32)] hover:bg-surface-2 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: `${action.tone}1A`, color: action.tone }}
              >
                <action.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-bold text-body text-center leading-5">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sessions needing attention — start classroom here, not 3 pages away */}
        <div className="lg:col-span-8 space-y-5">
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="جلسات کلاس‌های شما"
              description="هر جلسه را می‌توانید مستقیماً از همین بخش آغاز کنید"
              icon={Radio}
              action={
                <Link href="/app/sessions" className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
                  مدیریت کامل جلسات
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />

            {data.liveSessions.length === 0 && startableSessions.length === 0 ? (
              <EmptyState
                size="sm"
                icon={CalendarClock}
                title="جلسه‌ای زمان‌بندی نشده است"
                description="برای شروع تدریس آنلاین، ابتدا یک جلسه برای کلاس خود زمان‌بندی کنید."
                action={
                  <Button variant="primary" icon={Plus} onClick={() => (window.location.href = "/app/sessions")}>
                    زمان‌بندی جلسه جدید
                  </Button>
                }
              />
            ) : (
              <ul className="space-y-3">
                {[...data.liveSessions, ...startableSessions].slice(0, 5).map((session) => {
                  const isLive = session.status === "live";
                  return (
                    <li
                      key={session.id}
                      className="p-4 rounded-xl border transition-colors"
                      style={{
                        borderColor: isLive ? "rgba(25,168,120,0.28)" : "var(--color-line)",
                        background: isLive ? "linear-gradient(115deg,var(--color-success-soft) 0%,var(--color-surface) 55%)" : "var(--color-surface)",
                      }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge status={session.status} size="sm" />
                            {recordingFlag && isLive && session.recordingEnabled && (
                              <Badge variant="danger" size="sm">
                                ● در حال ضبط
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm font-extrabold text-ink mt-2">{session.title}</p>
                          <p className="text-[11px] text-ink-2 mt-1">
                            {session.classTitle} · {formatJalaliDate(session.scheduledStartAt, { withTime: true })} ·{" "}
                            {formatNumber(session.durationMinutes)} دقیقه
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isLive ? (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                icon={Radio}
                                loading={joiningId === session.id}
                                onClick={() => join(session.id)}
                              >
                                ورود به کلاس
                              </Button>
                              <Link href="/app/sessions">
                                <Button variant="outline" size="sm">
                                  مدیریت و پایان جلسه
                                </Button>
                              </Link>
                            </>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              icon={Radio}
                              loading={busyId === session.id}
                              onClick={() => handleStart(session.id)}
                            >
                              {busyId === session.id ? "در حال بررسی ظرفیت..." : "شروع کلاس زنده"}
                            </Button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Performance overview */}
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader title="نمای عملکرد آموزشی" icon={TrendingUp} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <ProgressBar
                value={data.kpis.avgAttendance}
                label="میانگین نرخ حضور دانشجویان"
                valueLabel={`${formatNumber(data.kpis.avgAttendance)}٪`}
                tone={data.kpis.avgAttendance >= 75 ? "success" : "warning"}
                size="lg"
              />
              <ProgressBar
                value={data.kpis.avgScore ?? 0}
                max={20}
                label="میانگین نمرات ثبت‌شده"
                valueLabel={data.kpis.avgScore !== null ? `${formatNumber(data.kpis.avgScore)} از ۲۰` : "هنوز ثبت نشده"}
                tone="brand"
                size="lg"
              />
              <ProgressBar
                value={data.kpis.pendingToGrade}
                max={Math.max(10, data.kpis.pendingToGrade)}
                label="تکالیف در انتظار تصحیح"
                valueLabel={`${formatNumber(data.kpis.pendingToGrade)} مورد`}
                tone={data.kpis.pendingToGrade > 5 ? "warning" : "accent"}
                size="lg"
              />
              {recordingFlag && (
                <ProgressBar
                  value={data.kpis.recordingsCount}
                  max={Math.max(10, data.kpis.recordingsCount)}
                  label="ضبط‌های منتشرشده"
                  valueLabel={`${formatNumber(data.kpis.recordingsCount)} جلسه`}
                  tone="accent"
                  size="lg"
                />
              )}
            </div>
          </section>
        </div>

        {/* Side column */}
        <div className="lg:col-span-4 space-y-5">
          <section className="surface-card p-5">
            <SectionHeader
              title="کلاس‌های اجرایی من"
              icon={Users}
              action={
                <Link href="/app/classes" className="text-xs font-bold text-primary hover:underline">
                  همه
                </Link>
              }
            />
            {data.courses.length === 0 ? (
              <p className="text-xs text-ink-3 text-center py-6">دوره‌ای به شما اختصاص نیافته است.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.courses.slice(0, 5).map((course) => (
                  <li key={course.id}>
                    <Link
                      href="/app/courses"
                      className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-2 transition-colors"
                    >
                      <div className="cover-art w-10 h-10 rounded-xl overflow-hidden shrink-0">
                        <img src={course.coverImage} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-ink line-clamp-1">{course.title}</p>
                        <p className="text-[10px] font-mono text-ink-3 mt-0.5">{course.code}</p>
                      </div>
                      <Badge variant="neutral" size="sm">
                        {formatNumber(course.progressPercent)}٪
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="surface-card p-5">
            <SectionHeader
              title="اعلان‌های اخیر"
              icon={Megaphone}
              action={
                <Link href="/app/notifications" className="text-xs font-bold text-primary hover:underline">
                  همه
                </Link>
              }
            />
            {data.announcements.length === 0 ? (
              <p className="text-xs text-ink-3 text-center py-6">اطلاعیه‌ای ثبت نشده است.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.announcements.slice(0, 4).map((a) => (
                  <li key={a.id} className="p-3 rounded-xl bg-surface-2 border border-divider">
                    <p className="text-xs font-bold text-ink leading-6">{a.title}</p>
                    <p className="text-[11px] text-ink-2 mt-1 leading-6 line-clamp-2">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="rounded-2xl border p-5"
            style={{ background: "linear-gradient(135deg,var(--color-accent-soft) 0%,var(--color-surface) 70%)", borderColor: "rgba(71,153,245,0.2)" }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-ink">کتابخانه محتوای آموزشی</p>
                <p className="text-[11px] text-ink-2 mt-0.5 leading-6">
                  جزوه‌ها و منابع درسی همیشه در دسترس دانشجویان هستند.
                </p>
              </div>
            </div>
            <Button variant="outline" block className="mt-4" onClick={() => (window.location.href = "/app/materials")}>
              مدیریت محتوا
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}

function PageHeaderInstructor({ name, planName }: { name: string; planName?: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-eyebrow mb-1">فضای تدریس</p>
        <h1 className="text-title">داشبورد تدریس — {name}</h1>
        <p className="text-sm text-ink-2 mt-1.5 leading-7 max-w-2xl">
          مدیریت جلسات آنلاین، تصحیح تکالیف و پیگیری عملکرد دانشجویان در یک فضای متمرکز
          {planName ? ` · پلن ${planName}` : ""}.
        </p>
      </div>
    </div>
  );
}
