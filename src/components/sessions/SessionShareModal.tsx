"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Link2, RefreshCw, Users } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { csvEscape, formatJalaliDate, formatNumber } from "@/lib/format";
import { SessionAccessEditor, cleanGuestFields, type AccessValue } from "./SessionAccessEditor";

interface ShareSession {
  id: string;
  title: string;
  accessMode: AccessValue["accessMode"];
  publicCode: string | null;
  guestFields: AccessValue["guestFields"];
  hasPasscode: boolean;
}

interface Guest {
  id: string;
  fullName: string;
  data: Record<string, string>;
  joinedAt: string;
}

export function SessionShareModal({
  session,
  onClose,
  onSaved,
}: {
  session: ShareSession | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [access, setAccess] = useState<AccessValue>({ accessMode: "enrolled", guestFields: [], guestPasscode: "" });
  const [code, setCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [tab, setTab] = useState<"access" | "guests">("access");

  useEffect(() => {
    if (!session) return;
    const t = setTimeout(() => {
      setAccess({ accessMode: session.accessMode, guestFields: session.guestFields ?? [], guestPasscode: "" });
      setCode(session.publicCode);
      setError(null);
      setTab("access");
      setGuests(null);
      fetch(`/api/v1/sessions/${session.id}/guests`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { guests: [] }))
        .then((d) => setGuests(d.guests ?? []))
        .catch(() => setGuests([]));
    }, 0);
    return () => clearTimeout(t);
  }, [session]);

  const link = code && typeof window !== "undefined" ? `${window.location.origin}/join/${code}` : "";

  const save = async (regenerateLink = false) => {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/sessions/${session.id}/access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessMode: access.accessMode,
          guestFields: cleanGuestFields(access.guestFields),
          guestPasscode: access.guestPasscode ? access.guestPasscode : undefined,
          regenerateLink,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "ذخیره نشد");
      setCode(d.publicCode);
      onSaved(regenerateLink ? "لینک جدید ساخته شد؛ لینک قبلی دیگر کار نمی‌کند." : "تنظیمات دسترسی کلاس ذخیره شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ذخیره");
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("کپی خودکار ممکن نشد؛ لینک را دستی انتخاب کنید.");
    }
  };

  const exportCsv = () => {
    if (!guests?.length || !session) return;
    const keys = session.guestFields.map((f) => f.key);
    const header = ["نام", ...session.guestFields.map((f) => f.label), "زمان ورود"];
    const rows = guests.map((g) => [g.fullName, ...keys.map((k) => g.data[k] ?? ""), formatJalaliDate(g.joinedAt, { withTime: true })]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `guests-${session.title}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const savedGuestMode = session?.accessMode !== "enrolled" && code;

  return (
    <Modal open={Boolean(session)} onClose={onClose} title="دسترسی و لینک ورود کلاس" subtitle={session?.title} maxWidth="max-w-2xl">
      <div className="flex gap-1 p-1 rounded-xl bg-fill mb-4 w-full sm:w-fit">
        {([["access", "دسترسی"], ["guests", `مهمان‌ها${guests?.length ? ` (${formatNumber(guests.length)})` : ""}`]] as const).map(([id, l]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`flex-1 sm:flex-none h-9 px-4 rounded-lg text-xs font-bold transition ${tab === id ? "bg-surface shadow-sm text-ink" : "text-ink-2"}`}>
            {l}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="mb-3 p-3 rounded-xl bg-danger-soft text-xs font-medium text-danger-deep">{error}</div>}

      {tab === "access" ? (
        <div className="space-y-4">
          {savedGuestMode && (
            <div className="rounded-2xl border border-primary/30 bg-primary-soft p-3.5">
              <p className="text-xs font-extrabold text-ink flex items-center gap-1.5"><Link2 className="w-4 h-4 text-primary" /> لینک ورود مهمان</p>
              <div className="mt-2 flex flex-col sm:flex-row gap-2">
                <input readOnly value={link} dir="ltr" onFocus={(e) => e.currentTarget.select()} className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-line bg-surface text-xs font-mono" />
                <div className="flex gap-2">
                  <Button type="button" variant="primary" icon={copied ? Check : Copy} onClick={copy}>{copied ? "کپی شد" : "کپی"}</Button>
                  <a href={link} target="_blank" rel="noreferrer" className="h-10 w-10 grid place-items-center rounded-lg border border-line bg-surface text-ink-2 hover:text-primary shrink-0" aria-label="باز کردن">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-ink-2">
                  {session?.hasPasscode ? "این کلاس رمز ورود دارد. " : ""}لینک را در پیامک، کانال یا سایت خودتان قرار دهید.
                </p>
                <button type="button" onClick={() => save(true)} disabled={saving} className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-2 hover:text-danger">
                  <RefreshCw className="w-3.5 h-3.5" /> ساخت لینک جدید
                </button>
              </div>
            </div>
          )}

          <SessionAccessEditor value={access} onChange={setAccess} />
          {access.accessMode !== "enrolled" && session?.hasPasscode && (
            <p className="text-[11px] text-ink-3 -mt-2">برای حفظ رمز فعلی، کادر رمز را خالی بگذارید.</p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>بستن</Button>
            <Button type="button" variant="primary" loading={saving} onClick={() => save(false)}>ذخیره تنظیمات</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-2">اطلاعاتی که مهمان‌ها هنگام ورود وارد کرده‌اند.</p>
            <Button type="button" variant="outline" icon={Download} onClick={exportCsv} disabled={!guests?.length}>خروجی اکسل</Button>
          </div>
          {guests === null ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-14 rounded-xl" />)}</div>
          ) : guests.length === 0 ? (
            <div className="py-10 text-center">
              <Users className="w-6 h-6 text-ink-3 mx-auto" />
              <p className="mt-2 text-sm font-bold text-ink">هنوز مهمانی وارد نشده</p>
            </div>
          ) : (
            <ul className="divide-y divide-divider rounded-xl border border-line overflow-hidden">
              {guests.map((g) => (
                <li key={g.id} className="p-3 bg-surface">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink truncate">{g.fullName}</p>
                    <span className="text-[11px] text-ink-3 shrink-0">{formatJalaliDate(g.joinedAt, { withTime: true })}</span>
                  </div>
                  {session && session.guestFields.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-2">
                      {session.guestFields.map((f) => (
                        <span key={f.key}><span className="text-ink-3">{f.label}:</span> {g.data[f.key] || "—"}</span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
