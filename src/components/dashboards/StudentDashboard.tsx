"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Play,
  Radio,
  Sparkles,
  TrendingUp,
  Video,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  ProgressBar,
  SectionHeader,
  SkeletonCard,
  StatusBadge,
  ToastBanner,
} from "@/components/ui";
import { useWorkspace } from "@/components/AppShell";
import { formatJalaliDate, formatNumber, toFaDigits } from "@/lib/format";
import { useDashboard, useSmartJoin } from "./useDashboard";

export function StudentDashboard() {
  const { me } = useWorkspace();
  const recordingFlag = me?.features?.recording === true;
  const { data, loading, error, retry } = useDashboard(me?.activeTenant?.id);
  const [toast, setToast] = useState<string | null>(null);
  const { join, joiningId } = useSmartJoin(setToast);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="surface-card p-8">
          <div className="skeleton h-6 w-52" />
          <div className="skeleton h-3 w-72 mt-3" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState onRetry={retry} />;
  }

  const nextClass = data.liveSessions[0] ?? data.upcomingSessions[0];
  const isLive = Boolean(data.liveSessions[0]);
  const progressAvg =
    data.courses.length > 0
      ? Math.round(data.courses.reduce((a, c) => a + c.progressPercent, 0) / data.courses.length)
      : 0;

  return (
    <div className="space-y-6">
      <ToastBanner message={toast} type="error" onClose={() => setToast(null)} />

      {/* 1. Welcome + at-a-glance status */}
      <PageHeader
        eyebrow="پورتال دانشجو"
        title={`سلام، ${me?.user.fullName ?? "دانشجوی گرامی"} 👋`}
        subtitle="همه‌چیز برای امروز شما آماده است: کلاس بعدی، تکالیف باقی‌مانده و میزان پیشرفت‌تان در یک نگاه."
        actions={
          <>
            <Button variant="soft" icon={Sparkles} onClick={() => (window.location.href = "/app/ai")}>
              دستیار هوشمند
            </Button>
            <Button variant="primary" icon={Radio} onClick={() => (window.location.href = "/app/sessions")}>
              کلاس‌های آنلاین
            </Button>
          </>
        }
      />

      {/* 2. Next class hero — the single most important action */}
      {nextClass ? (
        <section
          className="relative overflow-hidden rounded-2xl border p-6 sm:p-7"
          style={{
            background: isLive
              ? "linear-gradient(120deg, var(--color-success-soft) 0%, var(--color-surface) 62%)"
              : "linear-gradient(120deg, var(--color-primary-soft) 0%, var(--color-surface) 62%)",
            borderColor: isLive ? "rgba(25,168,120,0.24)" : "rgba(30, 111, 241,0.18)",
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <div
                className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-[var(--shadow-sm)]"
                style={{ backgroundColor: isLive ? "#19A878" : "#2F5BEA" }}
              >
                {isLive ? (
                  <Radio className="w-6 h-6 animate-pulse" aria-hidden="true" />
                ) : (
                  <CalendarClock className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  {isLive ? (
                    <Badge variant="success" size="sm" dot>
                      در حال برگزاری — هم‌اکنون
                    </Badge>
                  ) : (
                    <Badge variant="brand" size="sm">
                      جلسه پیش‌رو
                    </Badge>
                  )}
                  {recordingFlag && nextClass.recordingEnabled && (
                    <Badge variant="danger" size="sm">
                      ● با ضبط خودکار
                    </Badge>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-ink leading-snug">
                  {nextClass.title}
                </h2>
                <p className="text-sm text-ink-2 mt-1.5">
                  {nextClass.classTitle}
                  {nextClass.instructorName ? ` · استاد: ${nextClass.instructorName}` : ""}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-body-2 mt-2.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                    {formatJalaliDate(nextClass.scheduledStartAt, { withTime: true })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                    مدت {formatNumber(nextClass.durationMinutes)} دقیقه
                  </span>
                  {isLive && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                      {formatNumber(nextClass.totalParticipants)} نفر حاضر
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 shrink-0">
              {isLive ? (
                <Button
                  variant="primary"
                  size="lg"
                  icon={Play}
                  loading={joiningId === nextClass.id}
                  onClick={() => join(nextClass.id)}
                >
                  {joiningId === nextClass.id ? "در حال صدور لینک امن..." : "ورود هوشمند به کلاس"}
                </Button>
              ) : (
                <Button variant="primary" size="lg" icon={Radio} onClick={() => (window.location.href = "/app/sessions")}>
                  مشاهده جزئیات جلسه
                </Button>
              )}
              <Button variant="outline" size="md" icon={BookOpen} onClick={() => (window.location.href = "/app/materials")}>
                مرور جزوه‌های این جلسه
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <EmptyState
          icon={CalendarClock}
          title="جلسه‌ای در برنامه نیست"
          description="در حال حاضر کلاس آنلاینی برای شما زمان‌بندی نشده است. می‌توانید از جزوه‌ها و محتوای آموزشی دوره‌ها استفاده کنید."
          action={<Button variant="primary" icon={BookOpen} onClick={() => (window.location.href = "/app/courses")}>مشاهده دوره‌های من</Button>}
        />
      )}

      {/* 3. Learning status summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "کلاس‌های امروز و پیش‌رو",
            value: formatNumber(data.liveSessions.length + data.upcomingSessions.length),
            hint: `${formatNumber(data.liveSessions.length)} جلسه زنده`,
            icon: Radio,
            tone: "#19A878",
            bg: "var(--color-success-soft)",
            href: "/app/sessions",
          },
          {
            label: "تکالیف در انتظار ارسال",
            value: formatNumber(data.kpis.pendingStudentTasksCount),
            hint: "کارهایی که باید انجام دهید",
            icon: FileText,
            tone: "#F3A640",
            bg: "var(--color-warning-soft)",
            href: "/app/assignments",
          },
          {
            label: "میانگین نمرات",
            value: data.kpis.avgScore !== null ? `${toFaDigits(data.kpis.avgScore)} از ۲۰` : "—",
            hint: "بر اساس تکالیف و آزمون‌ها",
            icon: Award,
            tone: "#2F5BEA",
            bg: "var(--color-primary-soft)",
            href: "/app/grades",
          },
          {
            label: "نرخ حضور",
            value: `${formatNumber(data.kpis.avgAttendance)}٪`,
            hint: `${formatNumber(data.kpis.enrolledClassesCount)} کلاس فعال`,
            icon: CheckCircle2,
            tone: "#0EA5E9",
            bg: "var(--color-accent-soft)",
            href: "/app/attendance",
          },
        ].map((stat) => (
          <Link key={stat.label} href={stat.href} className="surface-card p-4 sm:p-5 group" data-interactive="true">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-ink-2 leading-5">{stat.label}</p>
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: stat.bg, color: stat.tone }}
              >
                <stat.icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
            </div>
            <p className="text-[22px] font-extrabold text-ink mt-2 tabular-nums">{stat.value}</p>
            <p className="text-[11px] text-ink-3 mt-1">{stat.hint}</p>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left / main column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Pending work — "what should I do?" */}
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="چه کاری باید انجام بدهم؟"
              description="تکالیف و آزمون‌هایی که به موعدشان نزدیک می‌شوید"
              icon={FileText}
              action={
                <Link href="/app/assignments" className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
                  همه تکالیف
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            {data.pendingStudentTasks.length === 0 ? (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-success-soft border border-[rgba(25,168,120,0.22)]">
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                <p className="text-sm font-medium text-success-deep">
                  عالی! همه تکالیف فعال را ارسال کرده‌اید. 🎉
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {data.pendingStudentTasks.slice(0, 4).map((task) => (
                  <li key={task.id}>
                    <Link
                      href="/app/assignments"
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line hover:border-[rgba(30, 111, 241,0.35)] hover:bg-surface-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-ink-2 mt-1">{task.classTitle}</p>
                      </div>
                      <div className="text-end shrink-0">
                        <Badge variant="warning" size="sm">
                          مهلت: {formatJalaliDate(task.dueAt)}
                        </Badge>
                        <p className="text-[11px] text-ink-3 mt-1.5 tabular-nums">
                          {formatNumber(task.maxScore)} نمره
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Courses + progress */}
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="وضعیت پیشرفتم در دوره‌ها"
              description="درصد تکمیل هر دوره بر اساس محتوای مشاهده‌شده و تکالیف انجام‌شده"
              icon={TrendingUp}
              action={
                <Link href="/app/courses" className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
                  همه دوره‌ها
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            {data.courses.length === 0 ? (
              <EmptyState
                size="sm"
                icon={BookOpen}
                title="هنوز در دوره‌ای ثبت‌نام نشده‌اید"
                description="پس از ثبت‌نام در دوره‌ها، روند پیشرفت شما در این بخش نمایش داده می‌شود."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {data.courses.slice(0, 4).map((course) => (
                    <Link
                      key={course.id}
                      href="/app/courses"
                      className="rounded-xl border border-line overflow-hidden bg-surface hover:border-[rgba(30, 111, 241,0.3)] hover:shadow-[var(--shadow-sm)] transition-all group"
                    >
                      <div className="cover-art relative h-28 overflow-hidden">
                        <img
                          src={course.coverImage}
                          alt=""
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-dark/35 to-transparent" aria-hidden="true" />
                        <span className="absolute top-2.5 start-2.5 px-2 py-0.5 rounded-md bg-white/92 text-body text-[10px] font-mono font-bold">
                          {course.code}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-2.5">
                        <p className="text-sm font-bold text-ink line-clamp-2 leading-6 min-h-[3rem]">
                          {course.title}
                        </p>
                        <ProgressBar
                          value={course.progressPercent}
                          size="sm"
                          tone="brand"
                          label="پیشرفت"
                          valueLabel={`${formatNumber(course.progressPercent)}٪`}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
                <div className="mt-4 pt-4 border-t border-divider">
                  <ProgressBar
                    value={progressAvg}
                    label="میانگین کل پیشرفت تحصیلی شما"
                    valueLabel={`${formatNumber(progressAvg)}٪`}
                    tone="accent"
                    size="lg"
                  />
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right / side column */}
        <div className="lg:col-span-4 space-y-5">
          {/* Upcoming schedule */}
          <section className="surface-card p-5">
            <SectionHeader title="برنامه پیش‌رو" icon={CalendarClock} />
            {data.upcomingSessions.length === 0 ? (
              <p className="text-xs text-ink-3 text-center py-6">جلسه زمان‌بندی‌شده دیگری ندارید.</p>
            ) : (
              <ul className="space-y-2">
                {data.upcomingSessions.slice(0, 4).map((s) => (
                  <li key={s.id} className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-surface-2 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <Clock className="w-[18px] h-[18px]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink line-clamp-1">{s.title}</p>
                      <p className="text-[11px] text-ink-2 mt-0.5">
                        {formatJalaliDate(s.scheduledStartAt, { withTime: true })}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Announcements */}
          <section className="surface-card p-5">
            <SectionHeader
              title="اطلاعیه‌ها"
              icon={Bell}
              action={
                <Link href="/app/notifications" className="text-xs font-bold text-primary hover:underline">
                  همه
                </Link>
              }
            />
            {data.announcements.length === 0 ? (
              <p className="text-xs text-ink-3 text-center py-6">اطلاعیه جدیدی ثبت نشده است.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.announcements.slice(0, 3).map((a) => (
                  <li key={a.id} className="p-3 rounded-xl bg-surface-2 border border-divider">
                    <div className="flex items-start gap-2">
                      {a.pinned && (
                        <Badge variant="brand" size="sm">
                          سنجاق‌شده
                        </Badge>
                      )}
                      <p className="text-xs font-bold text-ink leading-6">{a.title}</p>
                    </div>
                    <p className="text-[11px] text-ink-2 mt-1.5 leading-6 line-clamp-2">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent recordings */}
          {recordingFlag && (
            <section className="surface-card p-5">
              <SectionHeader
                title="آخرین ضبط‌ها"
                icon={Video}
                action={
                  <Link href="/app/recordings" className="text-xs font-bold text-primary hover:underline">
                    آرشیو
                  </Link>
                }
              />
              {data.recentRecordings.length === 0 ? (
                <p className="text-xs text-ink-3 text-center py-6">هنوز ضبطی در آرشیو نیست.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.recentRecordings.slice(0, 3).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2.5">
                      <p className="text-xs font-medium text-body truncate flex-1">{r.title}</p>
                      <StatusBadge status={r.status} size="sm" />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* AI quick entry */}
          <section
            className="rounded-2xl border p-5"
            style={{ background: "linear-gradient(135deg,var(--color-primary-soft) 0%,var(--color-surface) 70%)", borderColor: "rgba(30, 111, 241,0.18)" }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-ink">دستیار هوشمند Paramis AI</p>
                <p className="text-[11px] text-ink-2 mt-0.5 leading-6">
                  تولید سؤال، خلاصه‌سازی جزوه‌ها و مسیر مطالعه اختصاصی.
                </p>
              </div>
            </div>
            <Button variant="soft" block className="mt-4" iconEnd={ArrowLeft} onClick={() => (window.location.href = "/app/ai")}>
              شروع گفت‌وگو
            </Button>
          </section>
        </div>
      </div>

      <div className="flex justify-center lg:hidden">
        <Link href="/app/grades">
          <Button variant="outline" icon={Award}>
            مشاهده کارنامه کامل
          </Button>
        </Link>
      </div>
    </div>
  );
}
