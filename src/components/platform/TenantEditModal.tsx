"use client";
import { JalaliDateTimePicker } from "@/components/JalaliDateTimePicker";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button, Field, Input, Modal, Select, Textarea, ToastBanner } from "@/components/ui";

export interface EditableTenant {
  id: string;
  slug: string;
  name: string;
  brandColor: string;
  customDomain: string | null;
  status: string;
  planCode: string;
}

const STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "trial", label: "دوره‌ی آزمایشی" },
  { value: "suspended", label: "معلق" },
];

/** Full tenant editor for platform admins: identity, branding, domain, plan, status, subscription end. */
export function TenantEditModal({
  tenant,
  plans,
  onClose,
  onSaved,
}: {
  tenant: EditableTenant | null;
  plans: Array<{ code: string; nameFa: string }>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState({
    name: "", description: "", brandColor: "#2347E8", customDomain: "", status: "active", planCode: "", subscriptionEndsAt: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant) return;
    const t = setTimeout(() => {
      setError(null);
      setForm({
        name: tenant.name,
        description: "",
        brandColor: tenant.brandColor,
        customDomain: tenant.customDomain ?? "",
        status: tenant.status,
        planCode: tenant.planCode,
        subscriptionEndsAt: "",
      });
    }, 0);
    return () => clearTimeout(t);
  }, [tenant]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant) return;
    setSaving(true);
    setError(null);
    const body: Record<string, unknown> = {
      name: form.name,
      brandColor: form.brandColor,
      customDomain: form.customDomain.trim() || null,
      status: form.status,
      planCode: form.planCode,
    };
    if (form.description.trim()) body.description = form.description;
    if (form.subscriptionEndsAt) body.subscriptionEndsAt = new Date(`${form.subscriptionEndsAt}T23:59:59+03:30`).toISOString();
    try {
      const res = await fetch(`/api/v1/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "ذخیره‌ی تغییرات انجام نشد.");
        return;
      }
      onSaved(`تغییرات «${form.name}» ذخیره شد.`);
      onClose();
    } catch {
      setError("خطا در ارتباط با سرور.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={!!tenant} onClose={onClose} title="ویرایش سازمان" subtitle={tenant ? `${tenant.slug}.lms.paramistech.ir` : undefined} maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        <ToastBanner message={error} type="error" onClose={() => setError(null)} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="نام سازمان" required htmlFor="te-name">
            <Input id="te-name" required value={form.name} onChange={set("name")} />
          </Field>
          <Field label="رنگ برند" htmlFor="te-color" hint="رنگ دکمه‌ها و منوی این سازمان">
            <div className="flex items-center gap-2">
              <input type="color" aria-label="انتخاب رنگ" value={form.brandColor} onChange={set("brandColor")} className="h-11 w-14 rounded-xl border border-line bg-surface cursor-pointer" />
              <Input id="te-color" dir="ltr" value={form.brandColor} onChange={set("brandColor")} className="text-left font-mono" />
            </div>
          </Field>
          <Field label="پلن" htmlFor="te-plan">
            <Select id="te-plan" value={form.planCode} onChange={set("planCode")}>
              {plans.map((p) => <option key={p.code} value={p.code}>{p.nameFa}</option>)}
            </Select>
          </Field>
          <Field label="وضعیت" htmlFor="te-status">
            <Select id="te-status" value={form.status} onChange={set("status")}>
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="دامنه‌ی اختصاصی" htmlFor="te-domain" hint="اختیاری — مثل lms.example.ir">
            <Input id="te-domain" dir="ltr" value={form.customDomain} onChange={set("customDomain")} placeholder="lms.example.ir" className="text-left" />
          </Field>
          <Field label="تمدید اشتراک تا" htmlFor="te-ends" hint="خالی بگذارید تا تغییر نکند">
            <JalaliDateTimePicker id="te-ends" value={form.subscriptionEndsAt} onChange={(v: string) => setForm((f) => ({ ...f, subscriptionEndsAt: v }))} withTime={false} />
          </Field>
        </div>
        <Field label="توضیحات" htmlFor="te-desc" hint="خالی بگذارید تا توضیحات فعلی بماند">
          <Textarea id="te-desc" rows={3} value={form.description} onChange={set("description")} />
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-divider">
          <Button variant="ghost" onClick={onClose}>انصراف</Button>
          <Button type="submit" icon={Save} loading={saving}>ذخیره‌ی تغییرات</Button>
        </div>
      </form>
    </Modal>
  );
}
