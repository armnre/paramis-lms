"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  Database,
  HardDrive,
  LogOut,
  Plus,
  Radio,
  ShieldCheck,
  LayoutDashboard,
  Layers,
  ListChecks,
  Users,
} from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { PlanEditorModal, type PlanRow } from "@/components/platform/PlanEditorModal";
import { BbbHealthCard } from "@/components/BbbHealthCard";
import { TenantEditModal, type EditableTenant } from "@/components/platform/TenantEditModal";
import { KpiCard, LoadingGrid, Modal, ToastBanner } from "@/components/ui";
import { formatJalaliDate, formatNumber, formatStorage, formatToman } from "@/lib/format";

interface PlatformOverview {
  kpis: {
    totalTenants: number;
    activeTenants: number;
    suspendedTenants: number;
    totalUsers: number;
    totalCourses: number;
    totalClasses: number;
    totalRecordings: number;
    totalStorageMb: number;
    totalRevenueToman: number;
  };
  capacity: {
    config: {
      maxConcurrentRooms: number;
      maxParticipantsPerRoom: number;
      bbbNodeStatus: "healthy" | "degraded" | "maintenance";
      bbbNodeHost: string;
    };
    activeLiveRooms: number;
    remainingRooms: number;
    totalCurrentParticipants: number;
    totalTheoreticalCapacity: number;
    liveSessions: Array<{
      id: string;
      tenantName: string;
      tenantSlug: string;
      tenantColor: string;
      title: string;
      currentParticipants: number;
      maxParticipants: number;
      recordingEnabled: boolean;
      bbbNode: string;
    }>;
  };
  bbbMode: string;
  tenants: Array<{
    id: string;
    slug: string;
    name: string;
    brandColor: string;
    customDomain: string | null;
    status: string;
    planCode: string;
    planNameFa: string;
    storageUsedMb: number;
    storageLimitGb: number;
    usersCount: number;
    maxUsers: number;
    classesCount: number;
    maxClasses: number;
    liveRoomsCount: number;
    maxConcurrentRooms: number;
  }>;
  plans: PlanRow[];
  auditLogs: Array<{
    id: string;
    actorName: string;
    scope: string;
    action: string;
    resourceType: string;
    createdAt: string;
    ipAddress: string;
  }>;
  checklist: Array<{
    id: string;
    code: string;
    phase: string;
    category: string;
    title: string;
    isCompleted: boolean;
  }>;
  rlsStatus: {
    protectedCount: number;
    totalTables: number;
    tables: Array<{ table: string; rlsEnabled: boolean; policyCount: number }>;
  };
}

const PLATFORM_TABS = (checkPct: number) => [
  { id: "overview", label: "نمای کلی و مانیتورینگ BBB", short: "نمای کلی", icon: LayoutDashboard },
  { id: "tenants", label: "مدیریت سازمان‌ها", short: "سازمان‌ها", icon: Building2 },
  { id: "plans", label: "پلن‌ها و Entitlements", short: "پلن‌ها", icon: Layers },
  { id: "security", label: "امنیت، RLS و لاگ‌ها", short: "امنیت", icon: ShieldCheck },
  { id: "checklist", label: `چک‌لیست پذیرش MVP (${formatNumber(checkPct)}٪)`, short: "چک‌لیست", icon: ListChecks },
];

export default function PlatformAdminPage() {
  const router = useRouter();
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [tab, setTab] = useState<"overview" | "tenants" | "plans" | "security" | "checklist">("overview");
  const [loading, setLoading] = useState(true);
  const [openCreateTenant, setOpenCreateTenant] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Create tenant form
  const [tName, setTName] = useState("");
  const [tSlug, setTSlug] = useState("");
  const [tColor, setTColor] = useState("#2563EB");
  const [tPlan, setTPlan] = useState("professional");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");

  // Capacity settings
  const [maxRooms, setMaxRooms] = useState(3);
  const [maxPerRoom, setMaxPerRoom] = useState(50);
  const [bbbStatus, setBbbStatus] = useState<"healthy" | "degraded" | "maintenance">("healthy");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/platform/overview", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const d: PlatformOverview = await res.json();
        setData(d);
        setMaxRooms(d.capacity.config.maxConcurrentRooms);
        setMaxPerRoom(d.capacity.config.maxParticipantsPerRoom);
        setBbbStatus(d.capacity.config.bbbNodeStatus);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Deferred so this effect never writes state synchronously.
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleLogout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/platform/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tName,
        slug: tSlug.toLowerCase(),
        brandColor: tColor,
        planCode: tPlan,
        ownerFullName: ownerName,
        ownerEmail,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ msg: d.error ?? "خطا در ثبت سازمان", type: "error" });
      return;
    }
    setToast({ msg: `سازمان «${d.tenant.name}» با موفقیت ایجاد و فعال شد.`, type: "success" });
    setOpenCreateTenant(false);
    setTName("");
    setTSlug("");
    setOwnerName("");
    setOwnerEmail("");
    load();
  };

  const [editingTenant, setEditingTenant] = useState<EditableTenant | null>(null);

  const handleToggleTenant = async (id: string, current: string) => {
    const next = current === "active" ? "suspended" : "active";
    const res = await fetch(`/api/v1/platform/tenants/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      setToast({
        msg: next === "active" ? "سازمان فعال شد." : "سازمان معلق شد (بدون تأثیر بر سایر سازمان‌ها).",
        type: "success",
      });
      load();
    }
  };

  const handleSaveCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/platform/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        maxConcurrentRooms: Number(maxRooms),
        maxParticipantsPerRoom: Number(maxPerRoom),
        bbbNodeStatus: bbbStatus,
      }),
    });
    if (res.ok) {
      setToast({ msg: "تنظیمات ظرفیت مرکزی BigBlueButton به‌روزرسانی شد.", type: "success" });
      load();
    }
  };

  const handleToggleCheck = async (id: string, current: boolean) => {
    const res = await fetch("/api/v1/platform/checklist", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isCompleted: !current }),
    });
    if (res.ok) load();
  };

  const handleCopyChecklist = () => {
    if (!data) return;
    const text = data.checklist
      .map((i) => `[${i.isCompleted ? "x" : " "}] (${i.phase}) ${i.title}`)
      .join("\n");
    navigator.clipboard?.writeText(text);
    setToast({ msg: "چک‌لیست آماده‌سازی MVP در کلیپ‌بورد کپی شد.", type: "success" });
  };

  const [planEdit, setPlanEdit] = useState<{ open: boolean; plan: PlanRow | null }>({ open: false, plan: null });

  const handleUpdatePlanLimit = async (planId: string, field: string, value: number | boolean) => {
    const res = await fetch(`/api/v1/platform/plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    if (res.ok) {
      setToast({ msg: "سهمیه پلن در سیستم مرکزی Entitlements ذخیره شد.", type: "success" });
      load();
    }
  };

  const doneCount = data?.checklist.filter((c) => c.isCompleted).length ?? 0;
  const totalCheck = data?.checklist.length ?? 1;
  const checkPct = Math.round((doneCount / totalCheck) * 100);

  return (
    <div className="min-h-screen bg-fill">
      {/* Distinct Dark Slate Header for Super Admin Control Plane */}
      <header className="bg-[#0A1328] text-white border-b border-white/10 sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ParamisLogo dark subtitle="پنل مستقل مدیر کل پلتفرم (Super Admin)" />
            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-accent text-[10px] font-bold">
              <ShieldCheck className="w-3 h-3" />
              Global SaaS Infrastructure
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="hidden sm:inline text-xs text-ink-3 hover:text-white">
              سایت عمومی
            </Link>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="hidden md:flex max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 gap-1 overflow-x-auto pb-0">
          {PLATFORM_TABS(checkPct).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                tab === t.id ? "border-blue-400 text-white" : "border-transparent text-ink-3 hover:text-slate-200"
              }`}
            >
              <t.icon className="w-3.5 h-3.5" aria-hidden="true" />
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8 space-y-6">
        <BbbHealthCard />
        <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

        {loading || !data ? (
          <LoadingGrid count={4} />
        ) : (
          <>
            {tab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <KpiCard
                    label="سازمان‌های فعال مشتری"
                    value={`${formatNumber(data.kpis.activeTenants)} از ${formatNumber(data.kpis.totalTenants)}`}
                    hint={`${formatNumber(data.kpis.suspendedTenants)} معلق · جداسازی کامل داده`}
                    icon={Building2}
                    accentClass="bg-primary-soft text-primary"
                  />
                  <KpiCard
                    label="جلسات زنده هم‌زمان (BBB)"
                    value={`${formatNumber(data.capacity.activeLiveRooms)} / ${formatNumber(data.capacity.config.maxConcurrentRooms)}`}
                    hint={`${formatNumber(data.capacity.totalCurrentParticipants)} از ${formatNumber(data.capacity.totalTheoreticalCapacity)} نفر آنلاین`}
                    icon={Radio}
                    accentClass="bg-success-soft text-success-deep"
                  />
                  <KpiCard
                    label="کل کاربران و دوره‌ها"
                    value={data.kpis.totalUsers}
                    hint={`${formatNumber(data.kpis.totalCourses)} دوره · ${formatNumber(data.kpis.totalClasses)} کلاس`}
                    icon={Users}
                    accentClass="bg-sky-50 text-sky-600"
                  />
                  <KpiCard
                    label="مجموع درآمد اشتراک‌ها"
                    value={formatToman(data.kpis.totalRevenueToman)}
                    hint={`فضای مصرفی کل: ${formatStorage(data.kpis.totalStorageMb)}`}
                    icon={CreditCard}
                    accentClass="bg-warning-soft text-warning-deep"
                  />
                </div>

                {/* Live 3-Slot BBB Room Rack */}
                <div className="surface-card p-4 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-ink">
                        مانیتورینگ لحظه‌ای اتاق‌های زنده BigBlueButton (Scheduler مرکزی)
                      </h2>
                      <p className="text-xs text-ink-3 mt-0.5">
                        مدیر کل فقط متادیتای ظرفیت را مشاهده می‌کند و به محتوای خصوصی کلاس‌های سازمان‌ها دسترسی ندارد.
                      </p>
                    </div>
                    <span className="text-xs font-mono px-3 py-1 rounded-full bg-success-soft text-success-deep border border-success/30">
                      {data.capacity.config.bbbNodeHost}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {Array.from({ length: data.capacity.config.maxConcurrentRooms }).map((_, idx) => {
                      const slot = data.capacity.liveSessions[idx];
                      return (
                        <div
                          key={idx}
                          className={`p-5 rounded-2xl border ${
                            slot
                              ? "bg-surface border-success/30 shadow-sm"
                              : "bg-fill border-dashed border-slate-300 flex flex-col items-center justify-center text-center min-h-[140px]"
                          }`}
                        >
                          {slot ? (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-success-deep">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                  اسلات {formatNumber(idx + 1)} — زنده
                                </span>
                                <span
                                  className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                                  style={{ backgroundColor: slot.tenantColor }}
                                >
                                  {slot.tenantSlug}
                                </span>
                              </div>
                              <div>
                                <p className="text-xs font-bold text-ink">{slot.tenantName}</p>
                                <p className="text-[11px] text-ink-3 mt-0.5 truncate">{slot.title}</p>
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px]">
                                  <span className="text-ink-3">شرکت‌کنندگان</span>
                                  <span className="font-bold text-ink">
                                    {formatNumber(slot.currentParticipants)} / {formatNumber(slot.maxParticipants)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-fill overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.round((slot.currentParticipants / slot.maxParticipants) * 100)
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-ink-3 space-y-1">
                              <p className="text-xs font-bold text-ink-2">
                                اسلات {formatNumber(idx + 1)} — آزاد و آماده رزرو
                              </p>
                              <p className="text-[11px]">
                                ظرفیت {formatNumber(data.capacity.config.maxParticipantsPerRoom)} نفر
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Global Capacity Settings Form */}
                  <form
                    onSubmit={handleSaveCapacity}
                    className="pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                  >
                    <div>
                      <label className="block text-[11px] font-bold text-ink-2 mb-1">
                        سقف اتاق‌های هم‌زمان پلتفرم
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={maxRooms}
                        onChange={(e) => setMaxRooms(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-line text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-ink-2 mb-1">
                        حداکثر شرکت‌کننده در هر اتاق
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={200}
                        value={maxPerRoom}
                        onChange={(e) => setMaxPerRoom(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-line text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-ink-2 mb-1">
                        وضعیت سرور BigBlueButton
                      </label>
                      <select
                        value={bbbStatus}
                        onChange={(e) => setBbbStatus(e.target.value as typeof bbbStatus)}
                        className="w-full px-3 py-2 rounded-xl border border-line text-sm bg-surface"
                      >
                        <option value="healthy">سالم و پایدار (Healthy)</option>
                        <option value="degraded">تحت فشار (Degraded)</option>
                        <option value="maintenance">در حال تعمیرات (Maintenance)</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-ink hover:bg-slate-800 text-white text-xs font-bold h-[38px] cursor-pointer"
                    >
                      ذخیره ظرفیت سراسری
                    </button>
                  </form>
                </div>
              </div>
            )}

            {tab === "tenants" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base sm:text-lg font-extrabold text-ink">
                    همه سازمان‌های مشتری ({formatNumber(data.tenants.length)})
                  </h2>
                  <button
                    onClick={() => setOpenCreateTenant(true)}
                    className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span><span className="sm:hidden">سازمان جدید</span><span className="hidden sm:inline">ثبت و راه‌اندازی سازمان جدید</span></span>
                  </button>
                </div>

                <div className="md:hidden grid gap-3">
                  {data.tenants.map((t) => (
                    <div key={t.id} className="surface-card p-4">
                      <div className="flex items-start gap-3">
                        <span className="w-10 h-10 rounded-xl shrink-0 grid place-items-center text-white font-black" style={{ backgroundColor: t.brandColor }}>
                          {t.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-extrabold text-ink truncate">{t.name}</p>
                          <p dir="ltr" className="font-mono text-[11px] text-ink-3 truncate text-end">{t.slug}.lms.paramistech.ir</p>
                        </div>
                        <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${t.status === "active" ? "bg-success-soft text-success-deep" : "bg-danger-soft text-danger-deep"}`}>
                          {t.status === "active" ? "فعال" : "معلق"}
                        </span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-xl bg-surface-2 p-2.5"><dt className="text-ink-3">پلن</dt><dd className="font-bold text-ink mt-0.5">{t.planNameFa}</dd></div>
                        <div className="rounded-xl bg-surface-2 p-2.5"><dt className="text-ink-3">کاربران</dt><dd className="font-bold text-ink mt-0.5">{formatNumber(t.usersCount)} / {formatNumber(t.maxUsers)}</dd></div>
                        <div className="rounded-xl bg-surface-2 p-2.5"><dt className="text-ink-3">کلاس / زنده</dt><dd className="font-bold text-ink mt-0.5">{formatNumber(t.classesCount)} · <span className="text-success-deep">{formatNumber(t.liveRoomsCount)}</span></dd></div>
                        <div className="rounded-xl bg-surface-2 p-2.5"><dt className="text-ink-3">فضا</dt><dd className="font-bold text-ink mt-0.5">{formatStorage(t.storageUsedMb)} / {formatNumber(t.storageLimitGb)} GB</dd></div>
                      </dl>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button onClick={() => setEditingTenant(t)} className="h-10 rounded-xl font-bold text-xs bg-primary-soft text-primary">ویرایش</button>
                        <button onClick={() => handleToggleTenant(t.id, t.status)} className={`h-10 rounded-xl font-bold text-xs ${t.status === "active" ? "bg-danger-soft text-danger-deep" : "bg-success-soft text-success-deep"}`}>
                          {t.status === "active" ? "تعلیق" : "فعال‌سازی"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block surface-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-fill border-b border-line font-bold text-ink-3">
                        <tr>
                          <th className="px-4 py-3 text-start">سازمان و زیردامنه</th>
                          <th className="px-4 py-3 text-start">پلن اشتراک</th>
                          <th className="px-4 py-3 text-start">کاربران</th>
                          <th className="px-4 py-3 text-start">کلاس‌ها / زنده</th>
                          <th className="px-4 py-3 text-start">فضای ذخیره‌سازی</th>
                          <th className="px-4 py-3 text-start">وضعیت</th>
                          <th className="px-4 py-3 text-start">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.tenants.map((t) => (
                          <tr key={t.id} className="hover:bg-fill/70">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.brandColor }} />
                                <div>
                                  <p className="font-bold text-ink">{t.name}</p>
                                  <p className="font-mono text-[11px] text-ink-3 ltr-num text-end">
                                    {t.slug}.lms.paramistech.ir
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-ink-2">{t.planNameFa}</td>
                            <td className="px-4 py-3.5">
                              {formatNumber(t.usersCount)} / {formatNumber(t.maxUsers)}
                            </td>
                            <td className="px-4 py-3.5">
                              {formatNumber(t.classesCount)} کلاس ·{" "}
                              <span className="text-success-deep font-bold">
                                {formatNumber(t.liveRoomsCount)} زنده
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="inline-flex items-center gap-1">
                                <HardDrive className="w-3.5 h-3.5 text-ink-3" />
                                {formatStorage(t.storageUsedMb)} / {formatNumber(t.storageLimitGb)} GB
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  t.status === "active"
                                    ? "bg-success-soft text-success-deep border-success/30"
                                    : "bg-danger-soft text-danger-deep border-danger/30"
                                }`}
                              >
                                {t.status === "active" ? "فعال" : "معلق"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setEditingTenant(t)}
                                className="px-3 py-1 rounded-lg font-bold cursor-pointer bg-primary-soft text-primary hover:bg-primary hover:text-white transition-colors"
                              >
                                ویرایش
                              </button>
                              <button
                                onClick={() => handleToggleTenant(t.id, t.status)}
                                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                                  t.status === "active"
                                    ? "bg-danger-soft text-danger-deep hover:bg-danger-soft"
                                    : "bg-success-soft text-success-deep hover:bg-success-soft"
                                }`}
                              >
                                {t.status === "active" ? "تعلیق سازمان" : "فعال‌سازی مجدد"}
                              </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "plans" && (
              <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-2">قیمت، سهمیه و امکانات هر پلن را ویرایش کنید؛ صفحه تعرفه سایت و سقف مصرف سازمان‌ها فوراً به‌روز می‌شود.</p>
                <button onClick={() => setPlanEdit({ open: true, plan: null })} className="h-10 px-4 rounded-xl bg-primary text-white text-sm font-bold">+ پلن جدید</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {data.plans.map((p) => (
                  <div key={p.id} className={`surface-card p-6 space-y-4 ${p.isActive === false ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono font-bold text-primary uppercase">{p.code}</span>
                        <h3 className="text-base font-extrabold text-ink mt-0.5">{p.nameFa} {p.isPopular && <span className="text-[10px] align-middle bg-primary-soft text-primary rounded-full px-2 py-0.5">محبوب</span>}</h3>
                        <p className="text-sm font-bold text-ink-2 mt-1">{formatToman(p.priceMonthlyToman)} / ماه</p>
                        {p.priceYearlyToman ? <p className="text-[11px] text-ink-3">{formatToman(p.priceYearlyToman)} / سال</p> : null}
                      </div>
                      <button onClick={() => setPlanEdit({ open: true, plan: p })} className="h-9 px-3 rounded-xl border border-line text-xs font-bold text-ink-2 hover:text-primary hover:border-primary shrink-0">ویرایش کامل</button>
                    </div>
                    <div className="space-y-3 text-xs pt-3 border-t border-line">
                      <div className="flex items-center justify-between">
                        <span className="text-ink-2">حداکثر کاربران فعال</span>
                        <span className="font-bold">{formatNumber(p.maxUsers)} نفر</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-2">حداکثر کلاس‌ها</span>
                        <span className="font-bold">{formatNumber(p.maxClasses)} کلاس</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-2">اتاق زنده هم‌زمان</span>
                        <span className="font-bold">{formatNumber(p.maxConcurrentRooms)} اتاق</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-2">فضای ذخیره‌سازی</span>
                        <span className="font-bold">{formatNumber(p.storageLimitGb)} گیگابایت</span>
                      </div>
                      <label className="flex items-center justify-between pt-2 border-t border-line cursor-pointer">
                        <span className="font-medium text-ink-2">دسترسی به Paramis AI</span>
                        <input
                          type="checkbox"
                          checked={p.aiGatewayEnabled}
                          onChange={(e) => handleUpdatePlanLimit(p.id, "aiGatewayEnabled", e.target.checked)}
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-medium text-ink-2">برندینگ اختصاصی</span>
                        <input
                          type="checkbox"
                          checked={p.customBranding}
                          onChange={(e) => handleUpdatePlanLimit(p.id, "customBranding", e.target.checked)}
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-medium text-ink-2">دامنه اختصاصی مشتری</span>
                        <input
                          type="checkbox"
                          checked={p.customDomain}
                          onChange={(e) => handleUpdatePlanLimit(p.id, "customDomain", e.target.checked)}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              </div>
            )}

            {tab === "security" && (
              <div className="space-y-6">
                <div className="surface-card p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Database className="w-5 h-5 text-success-deep" />
                      <h2 className="text-base font-extrabold text-ink">
                        وضعیت PostgreSQL Row-Level Security (RLS)
                      </h2>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-success-soft text-success-deep border border-success/30 text-xs font-bold">
                      {formatNumber(data.rlsStatus.protectedCount)} از {formatNumber(data.rlsStatus.totalTables)} جدول محافظت‌شده
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {data.rlsStatus.tables.map((tbl) => (
                      <div
                        key={tbl.table}
                        className="px-3 py-2 rounded-xl bg-fill border border-line flex items-center justify-between text-xs"
                      >
                        <code className="font-mono text-[11px] text-ink truncate">{tbl.table}</code>
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${tbl.rlsEnabled ? "text-emerald-500" : "text-ink-3"}`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="surface-card overflow-hidden">
                  <div className="px-5 py-4 border-b border-line font-extrabold text-sm text-ink">
                    لاگ‌های امنیتی و حسابرسی سراسری (Audit Logs)
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {data.auditLogs.map((l) => (
                      <div key={l.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              l.scope === "platform"
                                ? "bg-ink text-white"
                                : "bg-primary-soft text-primary"
                            }`}
                          >
                            {l.scope === "platform" ? "پلتفرم" : "سازمان"}
                          </span>
                          <span className="font-bold text-ink">{l.actorName}</span>
                          <code className="font-mono text-[11px] bg-fill px-2 py-0.5 rounded">
                            {l.action}
                          </code>
                        </div>
                        <span className="text-ink-3">
                          {formatJalaliDate(l.createdAt, { withTime: true })} · {l.ipAddress}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "checklist" && (
              <div className="surface-card p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
                  <div>
                    <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
                      <ClipboardCheck className="w-5 h-5 text-primary" />
                      <span>چک‌لیست معیارهای پذیرش MVP (Definition of Done)</span>
                    </h2>
                    <p className="text-xs text-ink-3 mt-1">
                      پیشرفت آماده‌سازی پروژه: <strong className="text-ink">{formatNumber(checkPct)}٪</strong> —{" "}
                      {formatNumber(doneCount)} از {formatNumber(totalCheck)} مورد تکمیل‌شده
                    </p>
                  </div>
                  <button
                    onClick={handleCopyChecklist}
                    className="px-4 py-2 rounded-xl bg-fill hover:bg-fill-hover text-ink text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی چک‌لیست</span>
                  </button>
                </div>

                <div className="h-2.5 rounded-full bg-fill overflow-hidden">
                  <div className="h-full bg-primary transition-all" style={{ width: `${checkPct}%` }} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.checklist.map((item) => (
                    <label
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition ${
                        item.isCompleted
                          ? "bg-success-soft/40 border-success/30"
                          : "bg-surface border-line hover:bg-fill"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.isCompleted}
                        onChange={() => handleToggleCheck(item.id, item.isCompleted)}
                        className="mt-0.5 rounded accent-emerald-600"
                      />
                      <div>
                        <p className="text-xs font-bold text-ink">{item.title}</p>
                        <p className="text-[10px] font-mono text-ink-3 mt-0.5">{item.phase}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile bottom tab bar */}
      <nav aria-label="بخش‌های پنل مدیریت" className="md:hidden fixed bottom-3 inset-x-3 z-30 mb-[env(safe-area-inset-bottom)] rounded-[1.6rem] bg-[#0A1328]/95 border border-white/10 shadow-[var(--shadow-xl)] grid grid-cols-5 p-1.5">
        {PLATFORM_TABS(checkPct).map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id as typeof tab); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            aria-current={tab === t.id ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-2xl text-[10px] font-bold transition active:scale-95 ${tab === t.id ? "bg-white/10 text-white" : "text-white/55"}`}
          >
            <t.icon className="w-5 h-5" aria-hidden="true" />
            <span className="truncate max-w-full px-0.5">{t.short}</span>
          </button>
        ))}
      </nav>

      <TenantEditModal
        tenant={editingTenant}
        plans={data?.plans ?? []}
        onClose={() => setEditingTenant(null)}
        onSaved={(msg) => {
          setToast({ msg, type: "success" });
          load();
        }}
      />

      {/* Provision New Tenant Modal */}
      <Modal open={openCreateTenant} onClose={() => setOpenCreateTenant(false)} title="ثبت و فعال‌سازی سازمان جدید">
        <form onSubmit={handleCreateTenant} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">نام سازمان *</label>
              <input
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="آکادمی فناوری البرز"
                className="w-full px-3 py-2 rounded-xl border border-line text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">زیردامنه (انگلیسی) *</label>
              <input
                required
                dir="ltr"
                value={tSlug}
                onChange={(e) => setTSlug(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").toLowerCase())}
                placeholder="alborz-tech"
                className="w-full px-3 py-2 rounded-xl border border-line text-sm font-mono text-left"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">پلن اشتراک</label>
              <select value={tPlan} onChange={(e) => setTPlan(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-line text-sm bg-surface">
                <option value="starter">Starter</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">رنگ برند</label>
              <input type="color" value={tColor} onChange={(e) => setTColor(e.target.value)} className="w-full h-[38px] rounded-xl border border-line cursor-pointer" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">نام مالک اولیه *</label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-line text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">ایمیل مالک *</label>
              <input
                required
                type="email"
                dir="ltr"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-line text-sm text-left"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenCreateTenant(false)} className="px-4 py-2 rounded-xl bg-fill text-sm font-bold cursor-pointer">انصراف</button>
            <button type="submit" className="bg-primary text-white px-5 py-2 rounded-xl text-sm font-bold cursor-pointer">ایجاد سازمان</button>
          </div>
        </form>
      </Modal>
      <PlanEditorModal
        open={planEdit.open}
        plan={planEdit.plan}
        onClose={() => setPlanEdit({ open: false, plan: null })}
        onSaved={(msg) => {
          setToast({ msg, type: "success" });
          load();
        }}
      />
    </div>
  );
}
