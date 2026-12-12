"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Megaphone, Plus } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { EmptyState, Modal, PageHeader, ToastBanner } from "@/components/ui";
import { formatJalaliDate } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface NotifItem {
  id: string;
  title: string;
  body: string;
  category: string;
  channel: string;
  isRead: boolean;
  createdAt: string;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  authorName: string | null;
  targetRole: string;
  pinned: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const { me, refreshMe } = useWorkspace();
  const canCreate = hasPermission(me?.activeMembership?.role ?? "student", "announcements:create");
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const [anns, setAnns] = useState<AnnouncementItem[]>([]);
  const [openCreate, setOpenCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [targetRole, setTargetRole] = useState("all");
  const [channel, setChannel] = useState("in_app");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/notifications", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setNotifs(d.notifications ?? []);
      setAnns(d.announcements ?? []);
    }
  }, []);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/v1/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    setToast({ msg: "همه اعلان‌ها به عنوان خوانده‌شده علامت‌گذاری شدند.", type: "success" });
    await Promise.all([load(), refreshMe()]);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, targetRole, channel }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ msg: d.error ?? "خطا در ارسال اطلاعیه", type: "error" });
      return;
    }
    setToast({ msg: `اطلاعیه برای ${d.recipientsCount} نفر ارسال شد.`, type: "success" });
    setOpenCreate(false);
    setTitle("");
    setBody("");
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="اعلان‌ها و اطلاعیه‌های سازمانی"
        subtitle="رویدادهای شروع کلاس، انتشار ضبط، ثبت نمره و اطلاعیه‌های چندکاناله (سامانه، ایمیل، پیامک، تلگرام)."
        actions={
          <>
            <button
              onClick={markAllRead}
              className="bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>خواندن همه</span>
            </button>
            {canCreate && (
              <button
                onClick={() => setOpenCreate(true)}
                className="tenant-bg text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ارسال اطلاعیه جدید</span>
              </button>
            )}
          </>
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900">صندوق اعلان‌های شخصی شما</h2>
          {notifs.length === 0 ? (
            <EmptyState title="اعلانی وجود ندارد" description="همه رویدادهای آموزشی مهم در این بخش نمایش داده می‌شوند." icon={Bell} />
          ) : (
            notifs.map((n) => (
              <div
                key={n.id}
                className={`surface-card p-4 flex items-start justify-between gap-3 ${
                  !n.isRead ? "border-indigo-200 bg-indigo-50/30" : ""
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="w-2 h-2 rounded-full tenant-bg" />}
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.body}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatJalaliDate(n.createdAt, { withTime: true })} · کانال: {n.channel}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-4 h-4 tenant-text" />
            <span>تابلوی اطلاعیه‌های سازمان</span>
          </h2>
          {anns.map((a) => (
            <div key={a.id} className="surface-card p-4 space-y-1.5">
              <p className="text-sm font-bold text-slate-900">{a.title}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{a.body}</p>
              <p className="text-[11px] text-slate-400 pt-1">
                نویسنده: {a.authorName ?? "مدیریت"} · {formatJalaliDate(a.createdAt)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="ارسال اطلاعیه به اعضای سازمان">
        <form onSubmit={handleSend} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان اطلاعیه *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">متن اطلاعیه *</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">مخاطبان</label>
              <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                <option value="all">همه اعضای سازمان</option>
                <option value="student">فقط دانشجویان</option>
                <option value="instructor">فقط اساتید</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">کانال ارسال</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                <option value="in_app">اعلان داخل سامانه</option>
                <option value="email">ایمیل + سامانه</option>
                <option value="sms">پیامک + سامانه</option>
                <option value="telegram">ربات تلگرام</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenCreate(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer">انصراف</button>
            <button type="submit" className="tenant-bg text-white px-5 py-2 rounded-xl text-sm font-bold cursor-pointer">انتشار اطلاعیه</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
