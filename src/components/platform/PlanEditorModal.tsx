"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { cn, formatToman } from "@/lib/format";

export interface PlanRow {
  id: string;
  code: string;
  nameFa: string;
  subtitleFa?: string;
  descriptionFa?: string;
  priceMonthlyToman: number;
  priceYearlyToman?: number;
  maxUsers: number;
  maxClasses: number;
  maxConcurrentRooms: number;
  maxParticipantsPerRoom?: number;
  storageLimitGb: number;
  recordingEnabled?: boolean;
  aiGatewayEnabled: boolean;
  customBranding: boolean;
  customDomain: boolean;
  featuresJson?: string[];
  isPopular?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

const EMPTY: Omit<PlanRow, "id"> = {
  code: "", nameFa: "", subtitleFa: "", descriptionFa: "", priceMonthlyToman: 0, priceYearlyToman: 0,
  maxUsers: 50, maxClasses: 5, maxConcurrentRooms: 1, maxParticipantsPerRoom: 50, storageLimitGb: 10,
  recordingEnabled: true, aiGatewayEnabled: false, customBranding: false, customDomain: false,
  featuresJson: [], isPopular: false, isActive: true, sortOrder: 1,
};

const inputCls = "w-full h-11 px-3.5 rounded-xl border border-line bg-surface text-sm text-ink focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 transition";

function L({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-ink-2 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-3 mt-1">{hint}</span>}
    </label>
  );
}

/** Create or fully edit a subscription plan (prices, limits, features, visibility). */
export function PlanEditorModal({ plan, open, onClose, onSaved }: { plan: PlanRow | null; open: boolean; onClose: () => void; onSaved: (msg: string) => void }) {
  const [f, setF] = useState<Omit<PlanRow, "id">>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !plan;

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setF(plan ? { ...EMPTY, ...plan, featuresJson: plan.featuresJson ?? [] } : EMPTY);
      setError(null);
    }, 0);
    return () => clearTimeout(t);
  }, [open, plan]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Number(e.target.value.replace(/[^\d]/g, "")) as never);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = { ...f, featuresJson: (f.featuresJson ?? []).map((x) => x.trim()).filter(Boolean) };
    if (!isNew) delete (body as Partial<typeof body>).code;
    try {
      const res = await fetch(isNew ? "/api/v1/platform/plans" : `/api/v1/platform/plans/${plan!.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "ذخیره نشد");
      onSaved(isNew ? `پلن «${f.nameFa}» ساخته شد.` : `پلن «${f.nameFa}» به‌روزرسانی شد و روی همه سازمان‌های این پلن اعمال شد.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره");
    } finally {
      setSaving(false);
    }
  };

  const features = f.featuresJson ?? [];

  return (
    <Modal open={open} onClose={onClose} title={isNew ? "ساخت پلن جدید" : `ویرایش پلن ${plan?.nameFa ?? ""}`} subtitle="قیمت‌ها، سهمیه‌ها و امکانات؛ صفحه تعرفه‌های سایت خودکار به‌روز می‌شود." maxWidth="max-w-3xl">
      <form onSubmit={submit} className="space-y-5">
        {error && <div role="alert" className="p-3 rounded-xl bg-danger-soft text-xs font-medium text-danger-deep">{error}</div>}

        <fieldset className="space-y-3">
          <legend className="text-sm font-extrabold text-ink mb-2">معرفی</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <L label="نام فارسی پلن"><input required value={f.nameFa} onChange={(e) => set("nameFa", e.target.value)} className={inputCls} /></L>
            <L label="کد (انگلیسی، یکتا)" hint={isNew ? "مثلاً pro-plus" : "کد پلن قابل تغییر نیست."}>
              <input required dir="ltr" disabled={!isNew} value={f.code} onChange={(e) => set("code", e.target.value.toLowerCase())} className={cn(inputCls, "font-mono", !isNew && "bg-fill text-ink-3")} />
            </L>
          </div>
          <L label="زیرعنوان"><input value={f.subtitleFa ?? ""} onChange={(e) => set("subtitleFa", e.target.value)} placeholder="مثلاً: مناسب آموزشگاه‌های در حال رشد" className={inputCls} /></L>
          <L label="توضیح"><textarea rows={2} value={f.descriptionFa ?? ""} onChange={(e) => set("descriptionFa", e.target.value)} className={cn(inputCls, "h-auto py-2.5")} /></L>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-sm font-extrabold text-ink mb-2">قیمت (تومان)</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <L label="ماهانه" hint={formatToman(f.priceMonthlyToman)}><input inputMode="numeric" dir="ltr" value={f.priceMonthlyToman} onChange={num("priceMonthlyToman")} className={inputCls} /></L>
            <L label="سالانه" hint={`${formatToman(f.priceYearlyToman ?? 0)}${f.priceMonthlyToman ? ` · معادل ${Math.round((1 - (f.priceYearlyToman ?? 0) / (f.priceMonthlyToman * 12)) * 100)}٪ تخفیف` : ""}`}>
              <input inputMode="numeric" dir="ltr" value={f.priceYearlyToman ?? 0} onChange={num("priceYearlyToman")} className={inputCls} />
            </L>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-extrabold text-ink mb-2">سهمیه‌ها</legend>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <L label="کاربران"><input inputMode="numeric" dir="ltr" value={f.maxUsers} onChange={num("maxUsers")} className={inputCls} /></L>
            <L label="کلاس‌ها"><input inputMode="numeric" dir="ltr" value={f.maxClasses} onChange={num("maxClasses")} className={inputCls} /></L>
            <L label="اتاق زنده هم‌زمان"><input inputMode="numeric" dir="ltr" value={f.maxConcurrentRooms} onChange={num("maxConcurrentRooms")} className={inputCls} /></L>
            <L label="نفر در هر اتاق"><input inputMode="numeric" dir="ltr" value={f.maxParticipantsPerRoom ?? 50} onChange={num("maxParticipantsPerRoom")} className={inputCls} /></L>
            <L label="فضا (گیگابایت)"><input inputMode="numeric" dir="ltr" value={f.storageLimitGb} onChange={num("storageLimitGb")} className={inputCls} /></L>
            <L label="ترتیب نمایش"><input inputMode="numeric" dir="ltr" value={f.sortOrder ?? 1} onChange={num("sortOrder")} className={inputCls} /></L>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-extrabold text-ink mb-2">امکانات و نمایش</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {([
              ["recordingEnabled", "ضبط جلسات"],
              ["aiGatewayEnabled", "دستیار هوشمند Paramis AI"],
              ["customBranding", "برندینگ اختصاصی (حذف نام پارامیس)"],
              ["customDomain", "دامنه اختصاصی"],
              ["isPopular", "برچسب «محبوب‌ترین» در سایت"],
              ["isActive", "قابل خرید و نمایش در سایت"],
            ] as const).map(([k, label]) => (
              <label key={k} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-line cursor-pointer hover:bg-fill">
                <span className="text-sm text-ink">{label}</span>
                <input type="checkbox" checked={Boolean(f[k])} onChange={(e) => set(k, e.target.checked as never)} className="w-4 h-4 accent-[var(--color-primary)]" />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-extrabold text-ink mb-2">ویژگی‌های نمایشی در صفحه تعرفه</legend>
          <div className="space-y-2">
            {features.map((x, i) => (
              <div key={i} className="flex gap-2">
                <input value={x} onChange={(e) => set("featuresJson", features.map((y, j) => (j === i ? e.target.value : y)))} className={inputCls} />
                <button type="button" onClick={() => set("featuresJson", features.filter((_, j) => j !== i))} className="w-11 h-11 shrink-0 grid place-items-center rounded-xl border border-line text-ink-3 hover:text-danger" aria-label="حذف">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => set("featuresJson", [...features, ""])} className="h-9 px-3 rounded-xl bg-primary-soft text-primary text-xs font-bold inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> افزودن ویژگی
            </button>
          </div>
        </fieldset>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-divider">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>انصراف</Button>
          <Button type="submit" variant="primary" loading={saving}>{saving ? "در حال ذخیره…" : isNew ? "ساخت پلن" : "ذخیره پلن"}</Button>
        </div>
      </form>
    </Modal>
  );
}
