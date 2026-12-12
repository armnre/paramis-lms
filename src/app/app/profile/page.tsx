"use client";

import React, { useState } from "react";
import { Building2, KeyRound, Laptop, Save, ShieldCheck, Trash2 } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { Avatar, Badge, Button, ConfirmDialog, Field, Input, PageHeader, SectionHeader, ToastBanner } from "@/components/ui";
import { formatJalaliDate, TENANT_ROLE_LABELS } from "@/lib/format";
import { validatePasswordPolicy as validatePasswordFormat } from "@/lib/calculations";

export default function ProfilePage() {
  const { me, refreshMe, switchTenant } = useWorkspace();
  const [fullName, setFullName] = useState(me?.user.fullName ?? "");
  const [phone, setPhone] = useState(me?.user.phone ?? "");
  const [education, setEducation] = useState(me?.user.education ?? "");
  const [bio, setBio] = useState(me?.user.bio ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);

  if (!me) return null;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const res = await fetch("/api/v1/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone, education, bio }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ msg: d.error ?? "ذخیره پروفایل ناموفق بود.", type: "error" });
        return;
      }
      setToast({ msg: "اطلاعات پروفایل ذخیره شد.", type: "success" });
      await refreshMe();
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور. پروفایل ذخیره نشد.", type: "error" });
    } finally {
      setProfileSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPw !== confirmPw) {
      setPwError("تکرار رمز عبور جدید با مقدار اصلی یکسان نیست.");
      return;
    }
    const formatError = validatePasswordFormat(newPw);
    if (formatError) {
      setPwError(formatError);
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/v1/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwError(d.error ?? "تغییر رمز عبور ناموفق بود.");
        return;
      }
      setToast({ msg: d.message ?? "رمز عبور تغییر کرد.", type: "success" });
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      await refreshMe();
    } catch {
      setPwError("خطا در برقراری ارتباط با سرور. تغییر رمز انجام نشد.");
    } finally {
      setPwSaving(false);
    }
  };

  const revoke = async () => {
    if (!revokeId) return;
    const res = await fetch(`/api/v1/auth/sessions/${revokeId}`, { method: "DELETE" });
    setRevokeId(null);
    if (res.ok) {
      setToast({ msg: "نشست کاربری ابطال شد.", type: "success" });
      await refreshMe();
    } else {
      setToast({ msg: "ابطال نشست ناموفق بود.", type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="حساب کاربری" title="پروفایل و امنیت حساب" subtitle="اطلاعات شخصی، رمز عبور و نشست‌های فعال خود را مدیریت کنید." />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={saveProfile} className="surface-card p-6 space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={me.user.fullName} color={me.activeTenant?.brandColor} size={56} />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#171A2B] truncate">{me.user.fullName}</p>
                <p className="text-xs text-[#697087] ltr-num text-end truncate">{me.user.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="نام و نام خانوادگی" required htmlFor="pf-name">
                <Input id="pf-name" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Field>
              <Field label="شماره موبایل" htmlFor="pf-phone">
                <Input id="pf-phone" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="text-left" />
              </Field>
            </div>
            <Field label="مقطع و رشته تحصیلی" htmlFor="pf-edu">
              <Input id="pf-edu" value={education} onChange={(e) => setEducation(e.target.value)} />
            </Field>
            <Field label="درباره من" htmlFor="pf-bio">
              <textarea
                id="pf-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8EAF2] bg-white text-sm leading-7 focus:outline-none focus:border-[#1E6FF1]"
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" icon={Save} loading={profileSaving}>
                ذخیره پروفایل
              </Button>
            </div>
          </form>

          <form onSubmit={changePassword} className="surface-card p-6 space-y-5" aria-labelledby="pw-title">
            <SectionHeader title="تغییر رمز عبور" description="پس از تغییر، همه نشست‌های دیگر شما خاتمه می‌یابند." icon={KeyRound} />
            {pwError && (
              <div role="alert" className="p-3 rounded-xl bg-[#FDECEF] border border-[rgba(228,85,101,0.22)] text-xs font-medium text-[#C3364A]">
                {pwError}
              </div>
            )}
            <Field label="رمز عبور فعلی" required htmlFor="pw-current">
              <Input id="pw-current" type="password" dir="ltr" autoComplete="current-password" required value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="text-left" />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="رمز عبور جدید" required htmlFor="pw-new" hint="حداقل ۸ کاراکتر؛ ترکیبی از حروف انگلیسی و عدد">
                <Input id="pw-new" type="password" dir="ltr" autoComplete="new-password" required value={newPw} onChange={(e) => setNewPw(e.target.value)} className="text-left" />
              </Field>
              <Field label="تکرار رمز عبور جدید" required htmlFor="pw-confirm">
                <Input id="pw-confirm" type="password" dir="ltr" autoComplete="new-password" required value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className="text-left" />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" icon={ShieldCheck} loading={pwSaving}>
                تغییر رمز عبور
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="surface-card p-5 space-y-3" aria-label="عضویت‌های سازمانی">
            <SectionHeader title="سازمان‌های من" icon={Building2} />
            {me.memberships.map((m) => (
              <div key={m.tenantId} className="p-3 rounded-xl bg-[#FBFBFE] border border-[#E8EAF2] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#171A2B] truncate">{m.name}</p>
                  <p className="text-[11px] text-[#697087]">{TENANT_ROLE_LABELS[m.role] ?? m.role}</p>
                </div>
                {m.tenantId === me.activeTenant?.id ? (
                  <Badge variant="success" size="sm">فعال</Badge>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => switchTenant(m.tenantId)}>
                    ورود
                  </Button>
                )}
              </div>
            ))}
          </section>

          <section className="surface-card p-5 space-y-3" aria-label="نشست‌های فعال">
            <SectionHeader title="نشست‌های فعال" description="دستگاه‌هایی که با حساب شما وارد شده‌اند" icon={Laptop} />
            {me.activeSessions.map((s) => (
              <div key={s.id} className="p-3 rounded-xl border border-[#E8EAF2] flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[#333A4F]">{s.isCurrent ? "این دستگاه (نشست جاری)" : "نشست دیگر"}</p>
                  <p className="text-[11px] text-[#9AA1B4] ltr-num text-end">
                    {s.ipAddress} · {formatJalaliDate(s.createdAt, { withTime: true })}
                  </p>
                </div>
                {!s.isCurrent && (
                  <Button variant="ghost" size="sm" icon={Trash2} aria-label="ابطال این نشست" onClick={() => setRevokeId(s.id)} />
                )}
              </div>
            ))}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeId)}
        onClose={() => setRevokeId(null)}
        onConfirm={revoke}
        title="ابطال نشست"
        description="این نشست بلافاصله خاتمه می‌یابد و دستگاه مربوط باید دوباره وارد شود."
        confirmLabel="ابطال نشست"
      />
    </div>
  );
}
