"use client";

import React, { useEffect, useState } from "react";
import { Check, Save, Shield } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { PageHeader, ToastBanner } from "@/components/ui";
import { formatJalaliDate } from "@/lib/format";

const COLORS = ["#4F46E5", "#0D9488", "#D97706", "#2563EB", "#7C3AED", "#E11D48", "#059669"];

interface AuditItem {
  id: string;
  actorName: string;
  action: string;
  resourceType: string;
  ipAddress: string;
  createdAt: string;
}

export default function SettingsPage() {
  const { me, refreshMe } = useWorkspace();
  const t = me?.activeTenant;

  const [name, setName] = useState(t?.name ?? "");
  const [description, setDescription] = useState(t?.description ?? "");
  const [brandColor, setBrandColor] = useState(t?.brandColor ?? "#4F46E5");
  const [customDomain, setCustomDomain] = useState(t?.customDomain ?? "");
  const [timezone, setTimezone] = useState(t?.timezone ?? "Asia/Tehran");
  const [minAtt, setMinAtt] = useState(t?.policiesJson?.minAttendancePercent ?? 75);
  const [lateMin, setLateMin] = useState(t?.policiesJson?.lateThresholdMinutes ?? 10);
  const [allowResubmit, setAllowResubmit] = useState(t?.policiesJson?.allowAssignmentResubmission ?? true);
  const [defaultRec, setDefaultRec] = useState(t?.policiesJson?.defaultRecordingEnabled ?? true);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    // Sync form fields to the loaded tenant, deferred to the next tick so this
    // effect never writes state synchronously (react-hooks/set-state-in-effect).
    if (t) {
      const timer = setTimeout(() => {
        setName(t.name);
        setDescription(t.description);
        setBrandColor(t.brandColor);
        setCustomDomain(t.customDomain ?? "");
        setTimezone(t.timezone);
        setMinAtt(t.policiesJson?.minAttendancePercent ?? 75);
        setLateMin(t.policiesJson?.lateThresholdMinutes ?? 10);
        setAllowResubmit(t.policiesJson?.allowAssignmentResubmission ?? true);
        setDefaultRec(t.policiesJson?.defaultRecordingEnabled ?? true);
      }, 0);
      fetch("/api/v1/audit-logs", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setLogs(d.logs ?? []));
      return () => clearTimeout(timer);
    }
    fetch("/api/v1/audit-logs", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setLogs(d.logs ?? []));
  }, [t]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/v1/tenants/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          brandColor,
          customDomain: customDomain.trim() || null,
          timezone,
          policiesJson: {
            minAttendancePercent: Number(minAtt),
            lateThresholdMinutes: Number(lateMin),
            allowAssignmentResubmission: allowResubmit,
            defaultRecordingEnabled: defaultRec,
            waitingRoomDefault: t?.policiesJson?.waitingRoomDefault ?? false,
            allowStudentDownload: t?.policiesJson?.allowStudentDownload ?? true,
          },
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در ذخیره تنظیمات", type: "error" });
        return;
      }
      setToast({ msg: "تنظیمات و برندینگ سازمان ذخیره و اعمال شد.", type: "success" });
      await refreshMe();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="تنظیمات سازمان، برندینگ و لاگ امنیتی"
        subtitle="شخصی‌سازی رنگ سازمانی، منطقه زمانی، سیاست‌های آموزشی و مشاهده تاریخچه عملیات حساس."
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      <form onSubmit={handleSave} className="surface-card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نام سازمان</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">زیردامنه اختصاصی (ثابت)</label>
            <input
              disabled
              dir="ltr"
              value={`${t?.slug ?? ""}.lms.paramistech.ir`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm font-mono text-left"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">معرفی کوتاه سازمان</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              دامنه اختصاصی مشتری {t?.plan?.customDomain ? "(فعال)" : "(ویژه پلن Enterprise)"}
            </label>
            <input
              dir="ltr"
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              placeholder="learn.yourcompany.ir"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">منطقه زمانی نمایش تاریخ‌ها</label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Asia/Tehran">Asia/Tehran (ایران)</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
              <option value="Europe/Berlin">Europe/Berlin</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">رنگ اصلی برند سازمان</label>
          <div className="flex flex-wrap gap-2.5">
            {COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setBrandColor(hex)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm cursor-pointer ring-offset-2 transition"
                style={{
                  backgroundColor: hex,
                  outline: brandColor === hex ? `2px solid ${hex}` : "none",
                  outlineOffset: "2px",
                }}
              >
                {brandColor === hex && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">حداقل درصد حضور برای گواهینامه</label>
            <input
              type="number"
              min={0}
              max={100}
              value={minAtt}
              onChange={(e) => setMinAtt(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">آستانه ثبت تأخیر (دقیقه)</label>
            <input
              type="number"
              min={0}
              max={60}
              value={lateMin}
              onChange={(e) => setLateMin(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-700">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={allowResubmit} onChange={(e) => setAllowResubmit(e.target.checked)} />
            <span>مجاز بودن ارسال مجدد تکلیف به‌صورت پیش‌فرض</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={defaultRec} onChange={(e) => setDefaultRec(e.target.checked)} />
            <span>فعال‌سازی ضبط خودکار جلسات جدید</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="tenant-bg text-white px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "در حال ذخیره..." : "ذخیره تنظیمات سازمان"}</span>
          </button>
        </div>
      </form>

      {/* Audit Logs */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <Shield className="w-4 h-4 tenant-text" />
          <h3 className="text-sm font-extrabold text-slate-900">تاریخچه عملیات و لاگ امنیتی سازمان (Audit Log)</h3>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {logs.slice(0, 15).map((log) => (
            <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-slate-900">{log.actorName}</span>
                <span className="mx-2 text-slate-300">·</span>
                <code className="font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                  {log.action}
                </code>
              </div>
              <span className="text-slate-400">
                {formatJalaliDate(log.createdAt, { withTime: true })} · {log.ipAddress}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
