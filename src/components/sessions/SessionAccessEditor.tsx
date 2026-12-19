"use client";

import React from "react";
import { GripVertical, Lock, Plus, Trash2, UserPlus, Users, Globe2 } from "lucide-react";
import { cn } from "@/lib/format";

export type AccessMode = "enrolled" | "guest" | "both";
export interface GuestFieldDraft {
  key: string;
  label: string;
  type: "text" | "phone" | "email" | "number" | "select";
  required: boolean;
  options?: string[];
}
export interface AccessValue {
  accessMode: AccessMode;
  guestFields: GuestFieldDraft[];
  guestPasscode: string;
}

export const DEFAULT_GUEST_FIELDS: GuestFieldDraft[] = [
  { key: "mobile", label: "شماره موبایل", type: "phone", required: true },
];

const MODES: Array<{ id: AccessMode; icon: React.ComponentType<{ className?: string }>; title: string; desc: string }> = [
  { id: "enrolled", icon: Lock, title: "خصوصی", desc: "فقط کاربرانی که از قبل در کلاس تعریف شده‌اند" },
  { id: "guest", icon: Globe2, title: "مهمان با لینک", desc: "هر کسی با لینک و فرم ورود شما" },
  { id: "both", icon: Users, title: "ترکیبی", desc: "کاربران کلاس + مهمان‌ها با لینک" },
];

const PRESETS: GuestFieldDraft[] = [
  { key: "mobile", label: "شماره موبایل", type: "phone", required: true },
  { key: "email", label: "ایمیل", type: "email", required: false },
  { key: "national_id", label: "کد ملی", type: "number", required: false },
  { key: "organization", label: "نام سازمان / مدرسه", type: "text", required: false },
  { key: "city", label: "شهر", type: "text", required: false },
];

const TYPE_LABELS: Record<GuestFieldDraft["type"], string> = {
  text: "متن", phone: "موبایل", email: "ایمیل", number: "عدد", select: "انتخابی",
};

export function SessionAccessEditor({ value, onChange }: { value: AccessValue; onChange: (v: AccessValue) => void }) {
  const set = (patch: Partial<AccessValue>) => onChange({ ...value, ...patch });
  const setField = (i: number, patch: Partial<GuestFieldDraft>) =>
    set({ guestFields: value.guestFields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)) });
  const addField = (f?: GuestFieldDraft) => {
    if (value.guestFields.length >= 10) return;
    const used = new Set(value.guestFields.map((x) => x.key));
    const base = f ?? { key: "field", label: "", type: "text" as const, required: false };
    let key = base.key;
    let n = 2;
    while (used.has(key)) key = `${base.key}_${n++}`;
    set({ guestFields: [...value.guestFields, { ...base, key }] });
  };
  const guestOn = value.accessMode !== "enrolled";

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-bold text-ink-2 mb-2">چه کسانی می‌توانند وارد کلاس شوند؟</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {MODES.map((m) => {
            const active = value.accessMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => set({ accessMode: m.id, guestFields: m.id !== "enrolled" && value.guestFields.length === 0 ? DEFAULT_GUEST_FIELDS : value.guestFields })}
                className={cn(
                  "text-start p-3 rounded-xl border transition flex sm:flex-col gap-2.5 sm:gap-1.5",
                  active ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "border-line hover:border-line-strong hover:bg-fill"
                )}
                aria-pressed={active}
              >
                <m.icon className={cn("w-4 h-4 shrink-0 mt-0.5", active ? "text-primary" : "text-ink-3")} />
                <span>
                  <span className="block text-[13px] font-extrabold text-ink">{m.title}</span>
                  <span className="block text-[11px] text-ink-2 leading-5">{m.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {guestOn && (
        <div className="rounded-2xl border border-line bg-surface-2 p-3.5 space-y-3 anim-fade">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <p className="text-[13px] font-extrabold text-ink flex items-center gap-1.5"><UserPlus className="w-4 h-4 text-primary" /> فرم ورود مهمان</p>
              <p className="text-[11px] text-ink-2 mt-0.5">«نام و نام خانوادگی» همیشه پرسیده می‌شود. موارد دیگری که لازم دارید را اضافه کنید.</p>
            </div>
          </div>

          <div className="space-y-2">
            {value.guestFields.map((f, i) => (
              <div key={i} className="rounded-xl border border-line bg-surface p-2.5 grid grid-cols-[auto_1fr_auto] gap-2 items-start">
                <GripVertical className="w-4 h-4 text-ink-3 mt-3" aria-hidden="true" />
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem] gap-2 min-w-0">
                  <input
                    value={f.label}
                    onChange={(e) => setField(i, { label: e.target.value })}
                    placeholder="عنوان سؤال، مثلاً: رشته تحصیلی"
                    className="h-10 px-3 rounded-lg border border-line bg-surface text-sm min-w-0 focus:outline-none focus:border-primary"
                    aria-label="عنوان فیلد"
                  />
                  <select
                    value={f.type}
                    onChange={(e) => setField(i, { type: e.target.value as GuestFieldDraft["type"], options: e.target.value === "select" ? f.options ?? ["گزینه ۱", "گزینه ۲"] : undefined })}
                    className="h-10 px-2 rounded-lg border border-line bg-surface text-sm"
                    aria-label="نوع فیلد"
                  >
                    {Object.entries(TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  {f.type === "select" && (
                    <input
                      value={(f.options ?? []).join("، ")}
                      onChange={(e) => setField(i, { options: e.target.value.split(/[،,]/).map((x) => x.trim()).filter(Boolean) })}
                      placeholder="گزینه‌ها را با «،» جدا کنید"
                      className="sm:col-span-2 h-10 px-3 rounded-lg border border-line bg-surface text-sm focus:outline-none focus:border-primary"
                      aria-label="گزینه‌ها"
                    />
                  )}
                  <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-ink-2 cursor-pointer select-none">
                    <input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} className="accent-[var(--color-primary)] w-4 h-4" />
                    پاسخ اجباری است
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => set({ guestFields: value.guestFields.filter((_, idx) => idx !== i) })}
                  className="w-9 h-9 grid place-items-center rounded-lg text-ink-3 hover:text-danger hover:bg-danger-soft"
                  aria-label="حذف فیلد"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.filter((p) => !value.guestFields.some((f) => f.key === p.key)).map((p) => (
              <button key={p.key} type="button" onClick={() => addField(p)} className="h-8 px-2.5 rounded-full border border-dashed border-line-strong text-[11px] font-bold text-ink-2 hover:border-primary hover:text-primary">
                + {p.label}
              </button>
            ))}
            <button type="button" onClick={() => addField()} className="h-8 px-3 rounded-full bg-primary-soft text-primary text-[11px] font-bold inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> سؤال دلخواه
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1.5" htmlFor="guest-pass">رمز ورود مهمان (اختیاری)</label>
            <input
              id="guest-pass"
              value={value.guestPasscode}
              onChange={(e) => set({ guestPasscode: e.target.value })}
              placeholder="خالی بگذارید تا بدون رمز باشد"
              dir="ltr"
              className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** Normalizes drafts before sending: drops unlabeled fields and builds safe keys. */
export function cleanGuestFields(fields: GuestFieldDraft[]): GuestFieldDraft[] {
  return fields
    .filter((f) => f.label.trim())
    .map((f, i) => ({
      ...f,
      label: f.label.trim(),
      key: /^[a-z][a-z0-9_]{1,30}$/.test(f.key) ? f.key : `field_${i + 1}`,
      options: f.type === "select" ? (f.options ?? []).filter(Boolean) : undefined,
    }));
}
