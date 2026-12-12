"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { LoadingGrid, PageHeader, QuotaBar, ToastBanner } from "@/components/ui";
import { formatJalaliDate, formatNumber, formatStorage, formatToman } from "@/lib/format";

interface BillingPayload {
  tenant: {
    name: string;
    subscriptionStatus: string;
    billingCycle: string;
    subscriptionEndsAt: string | null;
  };
  entitlements: {
    plan: { id: string; code: string; nameFa: string };
    usage: {
      usersCount: number;
      classesCount: number;
      liveRoomsCount: number;
      storageUsedMb: number;
      storageLimitMb: number;
    };
    limits: {
      maxUsers: number;
      maxClasses: number;
      maxConcurrentRooms: number;
      storageLimitGb: number;
      aiGatewayEnabled: boolean;
      customBranding: boolean;
      customDomain: boolean;
    };
  };
  plans: Array<{
    id: string;
    code: string;
    nameFa: string;
    subtitleFa: string;
    priceMonthlyToman: number;
    priceYearlyToman: number;
    featuresJson: string[];
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    amountToman: number;
    billingCycle: string;
    status: string;
    description: string;
    createdAt: string;
    planNameFa: string;
  }>;
}

export default function BillingPage() {
  const { refreshMe } = useWorkspace();
  const [data, setData] = useState<BillingPayload | null>(null);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/billing", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleChangePlan = async (planCode: string) => {
    setBusyCode(planCode);
    setToast(null);
    try {
      const res = await fetch("/api/v1/billing/change-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, billingCycle: cycle }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در تغییر پلن", type: "error" });
        return;
      }
      setToast({
        msg: `اشتراک سازمان به «${d.plan.nameFa}» تغییر یافت و فاکتور ${d.invoice.invoiceNumber} صادر شد.`,
        type: "success",
      });
      await Promise.all([load(), refreshMe()]);
    } finally {
      setBusyCode(null);
    }
  };

  if (!data) return <LoadingGrid count={3} />;

  const { entitlements, plans, invoices, tenant } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="اشتراک SaaS، سهمیه‌ها و صورتحساب"
        subtitle="تمام محدودیت‌ها و قابلیت‌ها از طریق سیستم مرکزی Entitlements محاسبه و کنترل می‌شوند."
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {/* Current Usage Panel */}
      <div className="surface-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <span className="text-xs font-bold tenant-text">پلن فعال سازمان</span>
            <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">{entitlements.plan.nameFa}</h2>
          </div>
          <div className="text-xs text-slate-600">
            وضعیت: <strong className="text-emerald-700">فعال</strong> · پایان اشتراک:{" "}
            <strong className="text-slate-900">{formatJalaliDate(tenant.subscriptionEndsAt)}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <QuotaBar label="کاربران فعال" used={entitlements.usage.usersCount} max={entitlements.limits.maxUsers} />
          <QuotaBar label="کلاس‌های اجرایی" used={entitlements.usage.classesCount} max={entitlements.limits.maxClasses} />
          <QuotaBar
            label="سهمیه اتاق‌های زنده هم‌زمان سازمان"
            used={entitlements.usage.liveRoomsCount}
            max={entitlements.limits.maxConcurrentRooms}
          />
          <QuotaBar
            label="فضای ذخیره‌سازی (محتوا و ضبط)"
            used={entitlements.usage.storageUsedMb}
            max={entitlements.usage.storageLimitMb}
            usedLabel={formatStorage(entitlements.usage.storageUsedMb)}
            maxLabel={`${formatNumber(entitlements.limits.storageLimitGb)} گیگابایت`}
          />
        </div>
      </div>

      {/* Switch Plan */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">ارتقا یا تغییر پلن اشتراک</h3>
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 text-xs font-bold">
            <button
              onClick={() => setCycle("monthly")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${cycle === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
            >
              ماهانه
            </button>
            <button
              onClick={() => setCycle("yearly")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${cycle === "yearly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
            >
              سالانه
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((p) => {
            const isCurrent = p.code === entitlements.plan.code;
            const price = cycle === "yearly" ? p.priceYearlyToman : p.priceMonthlyToman;
            return (
              <div
                key={p.id}
                className={`surface-card p-5 flex flex-col justify-between gap-4 ${
                  isCurrent ? "tenant-border ring-1 ring-indigo-100" : ""
                }`}
              >
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">{p.nameFa}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{p.subtitleFa}</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-4">{formatToman(price)}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600">
                    {p.featuresJson.slice(0, 4).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  disabled={busyCode === p.code}
                  onClick={() => handleChangePlan(p.code)}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                    isCurrent
                      ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      : "tenant-bg text-white hover:opacity-95"
                  }`}
                >
                  {busyCode === p.code ? "در حال پردازش..." : isCurrent ? "تمدید پلن فعلی" : "انتخاب و فعال‌سازی"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <CreditCard className="w-4 h-4 tenant-text" />
          <h3 className="text-sm font-extrabold text-slate-900">تاریخچه فاکتورها و تراکنش‌ها</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 text-start">شماره فاکتور</th>
                <th className="px-4 py-3 text-start">شرح</th>
                <th className="px-4 py-3 text-start">مبلغ</th>
                <th className="px-4 py-3 text-start">تاریخ</th>
                <th className="px-4 py-3 text-start">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-800 ltr-num text-end">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 text-slate-700">{inv.description}</td>
                  <td className="px-4 py-3 font-bold text-slate-900">{formatToman(inv.amountToman)}</td>
                  <td className="px-4 py-3 text-slate-500">{formatJalaliDate(inv.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                      پرداخت‌شده
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
