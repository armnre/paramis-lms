"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CalendarClock,
  CreditCard,
  HardDrive,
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
  KpiCard,
  PageHeader,
  ProgressBar,
  SectionHeader,
  SkeletonCard,
  StatusBadge,
} from "@/components/ui";
import { useWorkspace } from "@/components/AppShell";
import { formatJalaliDate, formatNumber, formatStorage, toFaDigits } from "@/lib/format";
import { useDashboard } from "./useDashboard";

export function AdminDashboard() {
  const { me } = useWorkspace();
  const recordingFlag = me?.features?.recording === true;
  const { data, loading, error, retry } = useDashboard(me?.activeTenant?.id);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="surface-card p-8">
          <div className="skeleton h-6 w-64" />
          <div className="skeleton h-3 w-96 mt-3" />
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

  const { entitlements, platformCapacity, kpis } = data;
  const storagePct = entitlements.usage.storageLimitMb
    ? Math.round((entitlements.usage.storageUsedMb / entitlements.usage.storageLimitMb) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="پنل مدیریت سازمان"
        title={`نمای کلی ${me?.activeTenant?.name ?? "سازمان"}`}
        subtitle="پایش کاربران، دوره‌ها، کلاس‌های زنده، آمار آموزشی و سهمیه اشتراک سازمان شما."
        actions={
          <>
            <Button variant="outline" icon={Users} onClick={() => (window.location.href = "/app/users")}>
              مدیریت اعضا
            </Button>
            <Button variant="primary" icon={BookOpen} onClick={() => (window.location.href = "/app/courses")}>
              مدیریت دوره‌ها
            </Button>
          </>
        }
      />

      {/* Org KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="کاربران فعال سازمان"
          value={kpis.totalUsers}
          hint={`${formatNumber(kpis.studentsCount)} دانشجو · ${formatNumber(kpis.instructorsCount)} استاد`}
          icon={Users}
          accentClass="bg-primary-soft text-primary"
        />
        <KpiCard
          label="دوره‌ها و کلاس‌های اجرایی"
          value={`${formatNumber(kpis.coursesCount)} / ${formatNumber(kpis.classesCount)}`}
          hint="دوره آموزشی / کلاس اجرایی"
          icon={BookOpen}
          accentClass="bg-accent-soft text-accent"
        />
        <KpiCard
          label="ظرفیت زنده پلتفرم"
          value={`${formatNumber(platformCapacity.activeLiveRooms)} از ${formatNumber(platformCapacity.maxConcurrentRooms)}`}
          hint={`${formatNumber(platformCapacity.totalCurrentParticipants)} نفر آنلاین از ${formatNumber(
            platformCapacity.totalTheoreticalCapacity
          )} ظرفیت نظری`}
          icon={Radio}
          accentClass="bg-success-soft text-success"
        />
        <KpiCard
          label="عملکرد آموزشی"
          value={`${formatNumber(kpis.avgAttendance)}٪`}
          hint={
            kpis.avgScore !== null
              ? `میانگین نمره: ${toFaDigits(kpis.avgScore)} از ۲۰`
              : "میانگین نرخ حضور کلاس‌ها"
          }
          icon={TrendingUp}
          accentClass="bg-warning-soft text-warning"
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          {/* Subscription / quota usage */}
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="سهمیه و مصرف منابع"
              description={`پلن فعال: ${entitlements.plan.nameFa}`}
              icon={CreditCard}
              action={
                <Link href="/app/billing" className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
                  مدیریت اشتراک
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <ProgressBar
                value={entitlements.usage.usersCount}
                max={entitlements.limits.maxUsers}
                label="کاربران فعال"
                valueLabel={`${formatNumber(entitlements.usage.usersCount)} از ${formatNumber(entitlements.limits.maxUsers)}`}
                tone={entitlements.usage.usersCount / entitlements.limits.maxUsers > 0.85 ? "warning" : "brand"}
                size="lg"
              />
              <ProgressBar
                value={entitlements.usage.classesCount}
                max={entitlements.limits.maxClasses}
                label="کلاس‌های اجرایی"
                valueLabel={`${formatNumber(entitlements.usage.classesCount)} از ${formatNumber(entitlements.limits.maxClasses)}`}
                tone="accent"
                size="lg"
              />
              <ProgressBar
                value={entitlements.usage.liveRoomsCount}
                max={entitlements.limits.maxConcurrentRooms}
                label="اتاق‌های زنده هم‌زمان سازمان"
                valueLabel={`${formatNumber(entitlements.usage.liveRoomsCount)} از ${formatNumber(entitlements.limits.maxConcurrentRooms)}`}
                tone="success"
                size="lg"
              />
              <ProgressBar
                value={entitlements.usage.storageUsedMb}
                max={entitlements.usage.storageLimitMb}
                label={recordingFlag ? "فضای ذخیره‌سازی و ضبط" : "فضای ذخیره‌سازی و محتوا"}
                valueLabel={`${formatStorage(entitlements.usage.storageUsedMb)} از ${formatNumber(entitlements.limits.storageLimitGb)} گیگابایت`}
                tone={storagePct > 85 ? "warning" : "brand"}
                size="lg"
              />
            </div>
          </section>

          {/* Live + upcoming sessions */}
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="وضعیت جلسات آنلاین"
              description="کلاس‌های در حال برگزاری و زمان‌بندی‌شده سازمان"
              icon={Radio}
              action={
                <Link href="/app/sessions" className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1">
                  مدیریت جلسات
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            {data.liveSessions.length === 0 && data.upcomingSessions.length === 0 ? (
              <EmptyState
                size="sm"
                icon={CalendarClock}
                title="جلسه‌ای در برنامه نیست"
                description="هنوز جلسه آنلاینی برای کلاس‌های این سازمان زمان‌بندی نشده است."
              />
            ) : (
              <ul className="space-y-2.5">
                {[...data.liveSessions, ...data.upcomingSessions].slice(0, 5).map((session) => (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line hover:bg-surface-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink line-clamp-1">{session.title}</p>
                      <p className="text-[11px] text-ink-2 mt-1">
                        {session.classTitle} · {formatJalaliDate(session.scheduledStartAt, { withTime: true })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {session.status === "live" && (
                        <Badge variant="success" size="sm" dot>
                          {formatNumber(session.totalParticipants)} نفر
                        </Badge>
                      )}
                      <StatusBadge status={session.status} size="sm" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent announcements / activity */}
          <section className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="فعالیت‌های اخیر سازمان"
              description="آخرین اطلاعیه‌های منتشرشده"
              icon={Building2}
              action={
                <Link href="/app/notifications" className="text-xs font-bold text-primary hover:underline">
                  همه اعلان‌ها
                </Link>
              }
            />
            {data.announcements.length === 0 ? (
              <EmptyState
                size="sm"
                icon={Building2}
                title="اطلاعیه‌ای منتشر نشده است"
                description="برای اطلاع‌رسانی به اعضا، از بخش اعلان‌ها اطلاعیه جدید ارسال کنید."
              />
            ) : (
              <ul className="space-y-2.5">
                {data.announcements.map((a) => (
                  <li key={a.id} className="p-3.5 rounded-xl bg-surface-2 border border-divider">
                    <div className="flex items-center gap-2">
                      {a.pinned && <Badge variant="brand" size="sm">سنجاق‌شده</Badge>}
                      <p className="text-xs font-bold text-ink">{a.title}</p>
                    </div>
                    <p className="text-[11px] text-ink-2 mt-1.5 leading-6 line-clamp-2">{a.body}</p>
                    <p className="text-[10px] text-ink-3 mt-1.5">{formatJalaliDate(a.createdAt, { withTime: true })}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Side column */}
        <div className="lg:col-span-4 space-y-5">
          {/* Attendance stats */}
          <section className="surface-card p-5">
            <SectionHeader title="آمار حضور و غیاب" icon={UserCheck} />
            <div className="space-y-5">
              <ProgressBar
                value={kpis.avgAttendance}
                label="میانگین نرخ حضور سازمان"
                valueLabel={`${formatNumber(kpis.avgAttendance)}٪`}
                tone={kpis.avgAttendance >= 75 ? "success" : "warning"}
                size="lg"
              />
              <div className={`pt-4 border-t border-divider grid ${recordingFlag ? "grid-cols-2" : "grid-cols-1"} gap-3`}>
                {recordingFlag && (
                  <div className="p-3 rounded-xl bg-surface-2 text-center">
                    <p className="text-lg font-extrabold text-ink tabular-nums">{formatNumber(kpis.recordingsCount)}</p>
                    <p className="text-[10px] text-ink-2 mt-0.5">جلسات ضبط‌شده</p>
                  </div>
                )}
                <div className="p-3 rounded-xl bg-surface-2 text-center">
                  <p className="text-lg font-extrabold text-ink tabular-nums">
                    {formatNumber(kpis.pendingToGrade)}
                  </p>
                  <p className="text-[10px] text-ink-2 mt-0.5">در انتظار تصحیح</p>
                </div>
              </div>
              <Button variant="outline" block onClick={() => (window.location.href = "/app/attendance")}>
                مشاهده گزارش حضور و غیاب
              </Button>
            </div>
          </section>

          {/* Storage */}
          <section className="surface-card p-5">
            <SectionHeader title="فضای ذخیره‌سازی" icon={HardDrive} />
            <div className="space-y-4">
              <ProgressBar
                value={entitlements.usage.storageUsedMb}
                max={entitlements.usage.storageLimitMb}
                label={recordingFlag ? "مصرف فضای محتوا و ضبط" : "مصرف فضای محتوای آموزشی"}
                valueLabel={`${formatStorage(entitlements.usage.storageUsedMb)} از ${formatNumber(
                  entitlements.limits.storageLimitGb
                )} گیگابایت`}
                tone={storagePct > 85 ? "warning" : "brand"}
                size="lg"
              />
              <p className="text-[11px] text-ink-2 leading-6">
                {storagePct > 85
                  ? recordingFlag
                    ? "فضای ذخیره‌سازی رو به اتمام است. برای جلوگیری از قطع انتشار ضبط‌ها، پلن سازمان را ارتقا دهید."
                    : "فضای ذخیره‌سازی رو به اتمام است. برای ذخیره محتوای آموزشی بیشتر، پلن سازمان را ارتقا دهید."
                  : recordingFlag
                    ? "فضای کافی برای ذخیره محتوای آموزشی و ضبط جلسات در دسترس است."
                    : "فضای کافی برای ذخیره محتوای آموزشی در دسترس است."}
              </p>
            </div>
          </section>

          {/* Capacity awareness */}
          <section
            className="rounded-2xl border p-5"
            style={{
              background: "linear-gradient(135deg,var(--color-success-soft) 0%,var(--color-surface) 72%)",
              borderColor: "rgba(25,168,120,0.22)",
            }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-success text-white flex items-center justify-center shrink-0">
                <Radio className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-ink">ظرفیت کلاس‌های زنده</p>
                <p className="text-[11px] text-ink-2 mt-0.5 leading-6">
                  سهمیه شما: {formatNumber(entitlements.limits.maxConcurrentRooms)} اتاق هم‌زمان از{" "}
                  {formatNumber(platformCapacity.maxConcurrentRooms)} ظرفیت کل پلتفرم.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
