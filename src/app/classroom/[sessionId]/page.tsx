"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Hand,
  Info,
  Loader2,
  LogOut,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  UserCheck,
  Users,
  Video,
  VideoOff,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { ParamisLogo, ParamisMark } from "@/components/ParamisLogo";
import { StatusBadge } from "@/components/ui";
import { formatJalaliDate, formatNumber } from "@/lib/format";

interface SessionDetail {
  id: string;
  title: string;
  description: string;
  classTitle: string;
  courseTitle: string;
  instructorName: string | null;
  status: string;
  maxParticipants: number;
  currentParticipants: number;
  simulatedParticipants: number;
  totalParticipants: number;
  recordingEnabled: boolean;
  waitingRoomEnabled: boolean;
  scheduledStartAt: string;
  durationMinutes: number;
  bbbMeetingId: string;
  bbbNode: string;
}

interface ChatMessage {
  id: string;
  sender: string;
  role: string;
  text: string;
  time: string;
}

type RoomPhase = "prejoin" | "entering" | "active" | "error";
type DialogKind = "leave" | "end" | null;

const SLIDES = [
  {
    num: 1,
    title: "اهداف و سرفصل‌های جلسه آنلاین",
    bullets: [
      "مرور معماری و مفاهیم کلیدی جلسه قبل",
      "بررسی مثال‌های عملی و پیاده‌سازی گام‌به‌گام",
      "پرسش و پاسخ تعاملی و تحلیل پروژه میان‌ترم",
    ],
  },
  {
    num: 2,
    title: "معماری چندسازمانی و جداسازی امن داده‌ها",
    bullets: [
      "تخصیص tenant_id به تمامی موجودیت‌های آموزشی و فایل‌ها",
      "اعمال PostgreSQL Row-Level Security به‌عنوان لایه دفاعی مکمل",
      "نگهداری کلید امضای BigBlueButton صرفاً در سمت سرور (Backend)",
    ],
  },
  {
    num: 3,
    title: "جمع‌بندی، تمرین عملی و منابع تکمیلی",
    bullets: [
      "جزوه و اسلایدها در بخش «محتوای آموزشی» همیشه در دسترس است",
      "تمام منابع و تمرین‌های جلسه در بخش «محتوای آموزشی» دوره بارگذاری می‌شود",
      "مهلت ارسال تمرین جدید از طریق داشبورد دانشجو قابل پیگیری است",
    ],
  },
];

const PRIMARY_BTN =
  "inline-flex items-center justify-center gap-2 h-12 px-5 rounded-2xl bg-gradient-to-l from-[#1E3FD0] via-[#2347E8] to-[#4C8DFF] text-white text-sm font-extrabold shadow-[0_16px_36px_-14px_rgba(35,71,232,.9)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[.985] disabled:opacity-60 disabled:pointer-events-none transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9DB8FF]";

const GHOST_BTN =
  "inline-flex items-center justify-center gap-2 h-12 px-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white/85 text-sm font-bold active:scale-[.985] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9DB8FF]";

function ActionDialog({
  open,
  tone,
  icon: Icon,
  title,
  description,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
  extra,
}: {
  open: boolean;
  tone: "danger" | "warning";
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  extra?: { label: string; onClick: () => void };
}) {
  if (!open) return null;
  const toneTile =
    tone === "danger"
      ? "bg-danger/15 border-danger/25 text-[#FF8A97]"
      : "bg-warning/15 border-warning/25 text-[#FFC978]";
  const confirmCls =
    tone === "danger"
      ? "bg-danger hover:bg-danger-deep text-white shadow-[0_12px_30px_-12px_rgba(239,68,68,.9)]"
      : "bg-warning hover:bg-warning/90 text-[#1B1300] shadow-[0_12px_30px_-12px_rgba(245,158,11,.85)]";
  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="classroom-dialog-title"
    >
      <button
        type="button"
        aria-label="بستن پنجره"
        onClick={onCancel}
        disabled={busy}
        className="absolute inset-0 bg-[#020617]/70 backdrop-blur-sm cursor-default anim-fade"
      />
      <div className="relative w-full sm:max-w-sm rounded-t-[28px] sm:rounded-[28px] bg-[#0F1C38] border border-white/10 px-6 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-[0_24px_80px_-20px_rgba(0,0,0,.85)] anim-slide-up">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden="true" />
        <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${toneTile}`}>
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 id="classroom-dialog-title" className="mt-4 text-center text-base font-extrabold text-white">
          {title}
        </h2>
        <p className="mt-2 text-center text-[13px] text-white/65 leading-7">{description}</p>
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-12 rounded-2xl bg-white/[0.06] border border-white/10 text-sm font-bold text-white/85 hover:bg-white/[0.12] disabled:opacity-50 transition-colors"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`h-12 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 active:scale-[.98] disabled:opacity-70 transition ${confirmCls}`}
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Icon className="w-4 h-4" aria-hidden="true" />
            )}
            {busy ? "لحظه‌ای صبر کنید..." : confirmLabel}
          </button>
        </div>
        {extra && (
          <button
            type="button"
            onClick={extra.onClick}
            disabled={busy}
            className="mt-3 w-full h-11 rounded-2xl border border-danger/35 text-[#FF9BA6] text-xs font-bold hover:bg-danger/10 disabled:opacity-50 transition-colors"
          >
            {extra.label}
          </button>
        )}
      </div>
    </div>
  );
}

function ClassroomInner() {
  const params = useParams<{ sessionId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = params.sessionId;
  const token = searchParams.get("token");

  const [phase, setPhase] = useState<RoomPhase>("prejoin");
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [roomRole, setRoomRole] = useState<"moderator" | "attendee">("attendee");
  const [checksum, setChecksum] = useState("");
  const [bbbMode, setBbbMode] = useState<"external_bbb" | "paramis_smart_room">("paramis_smart_room");
  const [participants, setParticipants] = useState<Array<{ userId: string; fullName: string; isCurrentlyInRoom: boolean }>>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [enterStep, setEnterStep] = useState(0);

  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [screenShare, setScreenShare] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [sideTab, setSideTab] = useState<"chat" | "users">("chat");
  const [externalUrl, setExternalUrl] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogKind>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [slowLoad, setSlowLoad] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "sys-1",
      sender: "سیستم هوشمند پارامیس",
      role: "system",
      text: "به اتاق کلاس آنلاین خوش آمدید. حضور و غیاب شما به‌صورت خودکار ثبت می‌شود.",
      time: "اکنون",
    },
  ]);

  const enteredRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const fetchSessionState = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}`, { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      setSession(d.session);
      setBbbMode(d.bbbMode === "external_bbb" ? "external_bbb" : "paramis_smart_room");
      setParticipants(d.participants ?? []);
    } catch {
      // keep last known state; offline indicator handles connectivity
    }
  }, [sessionId]);

  const refreshState = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchSessionState();
    } finally {
      setRefreshing(false);
    }
  }, [fetchSessionState]);

  // Load session metadata for the pre-join screen (no join token consumed yet).
  // Polls while waiting on the pre-join screen and while the room is active.
  // Deferred so the effect never writes state synchronously.
  useEffect(() => {
    if (phase === "prejoin") {
      const kick = setTimeout(() => {
        void fetchSessionState();
      }, 0);
      const poll = setInterval(() => {
        void fetchSessionState();
      }, 15000);
      return () => {
        clearTimeout(kick);
        clearInterval(poll);
      };
    }
    if (phase === "active") {
      const poll = setInterval(() => {
        void fetchSessionState();
      }, 12000);
      return () => clearInterval(poll);
    }
    return;
  }, [phase, fetchSessionState]);

  useEffect(() => {
    const onOff = () => setIsOffline(true);
    const onOn = () => setIsOffline(false);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);
    const timer = setTimeout(() => setIsOffline(!navigator.onLine), 0);
    return () => {
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
      clearTimeout(timer);
    };
  }, []);

  // Visual step progression while the secure join handshake is in flight.
  useEffect(() => {
    if (phase !== "entering") return;
    const timer = setInterval(() => {
      setEnterStep((s) => Math.min(2, s + 1));
    }, 650);
    return () => clearInterval(timer);
  }, [phase]);

  // Once the room iframe is taking long, surface a helpful retry hint.
  useEffect(() => {
    if (phase !== "active" || !externalUrl || iframeLoaded) return;
    const timer = setTimeout(() => setSlowLoad(true), 9000);
    return () => clearTimeout(timer);
  }, [phase, externalUrl, iframeLoaded, iframeKey]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const handleEnter = useCallback(async () => {
    if (enteredRef.current) return;
    enteredRef.current = true;

    if (!token) {
      setPhase("error");
      setErrorMsg("توکن امنیتی ورود هوشمند یافت نشد. لطفاً از صفحه «کلاس‌های آنلاین» مجدداً اقدام کنید.");
      return;
    }

    setNotice(null);
    setEnterStep(0);
    setIframeLoaded(false);
    setSlowLoad(false);
    setIframeKey((k) => k + 1);
    setPhase("entering");
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPhase("error");
        setErrorMsg(d.error ?? "خطا در تأیید مجوز ورود به کلاس.");
        return;
      }
      setRoomRole(d.roomRole === "moderator" ? "moderator" : "attendee");
      setChecksum(d.checksum ?? "");
      setExternalUrl(typeof d.externalUrl === "string" ? d.externalUrl : null);
      await fetchSessionState();
      setPhase("active");
    } catch {
      setPhase("error");
      setErrorMsg("اتصال به سرور برقرار نشد. اینترنت خود را بررسی و دوباره تلاش کنید.");
    }
  }, [sessionId, token, fetchSessionState]);

  const retryFromError = useCallback(() => {
    enteredRef.current = false;
    void handleEnter();
  }, [handleEnter]);

  const reloadIframe = useCallback(() => {
    setIframeLoaded(false);
    setSlowLoad(false);
    setIframeKey((k) => k + 1);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (stageRef.current?.requestFullscreen) {
        await stageRef.current.requestFullscreen();
      }
    } catch {
      // Some browsers reject fullscreen outside a direct user gesture; ignore.
    }
  }, []);

  const closeDialog = useCallback(() => {
    if (!actionBusy) setDialog(null);
  }, [actionBusy]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDialog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, closeDialog]);

  const confirmLeave = async () => {
    setActionBusy(true);
    try {
      await fetch(`/api/v1/sessions/${sessionId}/leave`, { method: "POST" });
    } catch {
      // Even if the beacon fails, the student should be able to return to the list.
    }
    router.push("/app/sessions");
  };

  const confirmEnd = async () => {
    setActionBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}/end`, { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(d.error ?? "خطا در پایان جلسه");
        setActionBusy(false);
        setDialog(null);
        return;
      }
      router.push("/app/sessions");
    } catch {
      setNotice("خطا در برقراری ارتباط با سرور");
      setActionBusy(false);
      setDialog(null);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        sender: roomRole === "moderator" ? "استاد (شما)" : "دانشجو (شما)",
        role: roomRole,
        text: chatInput.trim(),
        time: new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(new Date()),
      },
    ]);
    setChatInput("");
  };

  const leaveDialog = (
    <ActionDialog
      open={dialog === "leave"}
      tone="warning"
      icon={LogOut}
      title={roomRole === "moderator" ? "از کلاس خارج می‌شوید؟" : "خروج از کلاس"}
      description={
        roomRole === "moderator"
          ? "با خروج شما، جلسه برای سایر اعضا ادامه پیدا می‌کند. حضور شما ثبت و اتاق برایتان بسته می‌شود."
          : "با خروج، حضور و مدت مشارکت شما ثبت می‌شود و می‌توانید از صفحه کلاس‌های آنلاین دوباره وارد شوید."
      }
      confirmLabel="خروج از کلاس"
      busy={actionBusy}
      onCancel={closeDialog}
      onConfirm={confirmLeave}
      extra={
        roomRole === "moderator"
          ? { label: "پایان کلاس برای همه شرکت‌کنندگان", onClick: () => setDialog("end") }
          : undefined
      }
    />
  );

  const endDialog = (
    <ActionDialog
      open={dialog === "end"}
      tone="danger"
      icon={Square}
      title="پایان کلاس برای همه"
      description={`جلسه «${session?.title ?? ""}» برای همه شرکت‌کنندگان پایان می‌یابد، ظرفیت اتاق آزاد می‌شود و حضور و غیاب نهایی ثبت می‌گردد. این عمل قابل بازگشت نیست.`}
      confirmLabel="پایان کلاس"
      busy={actionBusy}
      onCancel={closeDialog}
      onConfirm={confirmEnd}
    />
  );

  /* ------------------------------------------------------------------ */
  /* ERROR STATE                                                         */
  /* ------------------------------------------------------------------ */
  if (phase === "error") {
    return (
      <div className="min-h-[100dvh] bg-[#060D1F] text-white flex items-center justify-center p-4 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-danger/20 blur-[110px]" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-primary/25 blur-[110px]" aria-hidden="true" />
        <div className="relative max-w-md w-full rounded-[28px] bg-[#0F1C38]/90 backdrop-blur-xl border border-white/10 p-7 sm:p-8 text-center space-y-5 shadow-2xl anim-slide-up">
          <div className="w-16 h-16 rounded-2xl bg-danger/15 border border-danger/25 text-[#FF8A97] flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg sm:text-xl font-extrabold">ورود به اتاق انجام نشد</h1>
            <p className="text-sm text-white/70 leading-7">{errorMsg}</p>
          </div>
          <div className="flex flex-col gap-2.5 pt-1">
            <button type="button" onClick={() => router.push("/app/sessions")} className={PRIMARY_BTN}>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              بازگشت به کلاس‌های آنلاین
            </button>
            <button type="button" onClick={retryFromError} className={GHOST_BTN}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              تلاش مجدد
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* ENTERING (loading)                                                  */
  /* ------------------------------------------------------------------ */
  if (phase === "entering") {
    const steps = ["تأیید هویت و نقش شما", "آماده‌سازی اتاق کلاس", "اتصال به کلاس آنلاین"];
    return (
      <div className="min-h-[100dvh] bg-[#060D1F] text-white flex items-center justify-center p-4 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-primary/25 blur-[130px]" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -right-24 w-[420px] h-[420px] rounded-full bg-[#4C8DFF]/20 blur-[130px]" aria-hidden="true" />
        <div className="relative w-full max-w-sm text-center space-y-7 anim-fade">
          <div className="relative w-20 h-20 mx-auto">
            <div className="absolute inset-0 rounded-[26px] bg-primary/35 blur-2xl animate-pulse" aria-hidden="true" />
            <div className="relative w-20 h-20 rounded-[26px] bg-white/[0.06] border border-white/15 flex items-center justify-center shadow-2xl">
              <ParamisMark size={42} accent="#2347E8" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold">در حال آماده‌سازی کلاس شما</h1>
            <p className="text-sm text-white/60 leading-7 truncate">{session?.title ?? "لحظه‌ای صبر کنید..."}</p>
          </div>
          <div className="rounded-3xl bg-white/[0.05] border border-white/10 p-5 space-y-3.5 text-start">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-3 text-xs">
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 ${
                    i < enterStep
                      ? "bg-[#4ADE9B]/15 text-[#4ADE9B]"
                      : i === enterStep
                      ? "bg-primary/25 text-[#9DB8FF]"
                      : "bg-white/[0.05] text-white/30"
                  }`}
                >
                  {i < enterStep ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : i === enterStep ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                  )}
                </span>
                <span className={i <= enterStep ? "text-white font-bold" : "text-white/45"}>{s}</span>
              </div>
            ))}
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full w-full rounded-full bg-gradient-to-l from-[#2347E8] to-[#4C8DFF]"
              style={{ animation: "px-indeterminate 1.3s ease-in-out infinite" }}
            />
          </div>
          <p className="text-[11px] text-white/40 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            اتصال شما رمزنگاری‌شده و امن است
          </p>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* PRE-JOIN                                                            */
  /* ------------------------------------------------------------------ */
  if (phase === "prejoin") {
    const canJoin = session?.status === "live";
    const roleLabel = roomRole === "moderator" ? "مدیر جلسه" : "شرکت‌کننده";
    const metaItems = [
      { label: "دوره", value: session?.courseTitle ?? "—", icon: BookOpen },
      { label: "کلاس", value: session?.classTitle ?? "—", icon: Users },
      { label: "مدرس", value: session?.instructorName ?? "—", icon: GraduationCap },
      {
        label: "زمان شروع",
        value: session ? formatJalaliDate(session.scheduledStartAt, { withTime: true }) : "—",
        icon: CalendarClock,
      },
      { label: "مدت جلسه", value: session ? `${formatNumber(session.durationMinutes)} دقیقه` : "—", icon: Clock },
      {
        label: "حاضرین",
        value: session ? `${formatNumber(session.totalParticipants)} از ${formatNumber(session.maxParticipants)} نفر` : "—",
        icon: Users,
      },
    ];
    const guideItems = [
      { icon: Mic, title: "میکروفون", text: "برای صحبت کافی است میکروفون را روشن کنید؛ اگر مرورگر اجازه خواست، تأیید کنید." },
      { icon: Video, title: "دوربین", text: "تصویر شما به‌صورت پیش‌فرض خاموش است و هر زمان بخواهید می‌توانید آن را روشن کنید." },
      { icon: ShieldCheck, title: "ورود امن", text: "ورود شما با لینک اختصاصی و یک‌بارمصرف انجام می‌شود و فقط برای شما صادر شده است." },
      { icon: Wifi, title: "اینترنت پایدار", text: "برای بهترین کیفیت صدا و تصویر، از اتصال پایدار و مرورگر به‌روز استفاده کنید." },
    ];

    return (
      <div className="min-h-[100dvh] bg-[#060D1F] text-white relative overflow-hidden">
        <div className="pointer-events-none absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full bg-primary/25 blur-[130px]" aria-hidden="true" />
        <div className="pointer-events-none absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full bg-[#4C8DFF]/15 blur-[130px]" aria-hidden="true" />

        <header className="relative z-10 border-b border-white/[0.07] bg-[#060D1F]/70 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <ParamisLogo dark />
            <Link
              href="/app/sessions"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white/75 hover:text-white h-10 px-3.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] transition-colors"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              بازگشت به جلسات
            </Link>
          </div>
        </header>

        <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 sm:gap-6 lg:items-start">
            {/* Hero */}
            <section className="order-1 lg:col-start-1 lg:row-start-1 hero-mesh rounded-[28px] p-6 sm:p-8 relative overflow-hidden border border-white/10 shadow-[0_30px_80px_-30px_rgba(8,20,60,.9)] anim-slide-up">
              <div className="pointer-events-none absolute inset-0 grid-dots opacity-[0.18]" aria-hidden="true" />
              <div className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#4C8DFF]/30 blur-[90px]" aria-hidden="true" />
              <div className="relative space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={session?.status ?? "scheduled"} />
                  {session?.waitingRoomEnabled && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-lg bg-warning/15 border border-warning/30 text-[#FFD9A0] text-[11px] font-bold">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      اتاق انتظار فعال
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-lg bg-primary/20 border border-primary/35 text-[#CFE0FF] text-[11px] font-bold">
                    <UserCheck className="w-3.5 h-3.5 text-[#9DB8FF]" aria-hidden="true" />
                    ورود به‌عنوان {roleLabel}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-[34px] font-black leading-[1.35] tracking-tight">
                  {session?.title ?? "در حال دریافت اطلاعات جلسه..."}
                </h1>
                <p className="text-white/70 text-sm leading-7 max-w-2xl">
                  {session?.description || "در این کلاس، درس را همراه با ارائه‌ی استاد، پرسش و پاسخ زنده و گفت‌وگوی مستقیم با هم‌کلاسی‌ها تجربه می‌کنید."}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {session && (
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-black/20 border border-white/10 text-[11px] font-bold text-white/85">
                      <CalendarClock className="w-3.5 h-3.5 text-[#9DB8FF]" aria-hidden="true" />
                      {formatJalaliDate(session.scheduledStartAt, { withTime: true })}
                    </span>
                  )}
                  {session && (
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-black/20 border border-white/10 text-[11px] font-bold text-white/85">
                      <Clock className="w-3.5 h-3.5 text-[#9DB8FF]" aria-hidden="true" />
                      {formatNumber(session.durationMinutes)} دقیقه
                    </span>
                  )}
                  {session?.instructorName && (
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-black/20 border border-white/10 text-[11px] font-bold text-white/85">
                      <GraduationCap className="w-3.5 h-3.5 text-[#9DB8FF]" aria-hidden="true" />
                      {session.instructorName}
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Join panel */}
            <aside className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-6">
              <div className="rounded-[28px] bg-white/[0.055] backdrop-blur-xl border border-white/10 p-5 sm:p-6 space-y-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,.75)] anim-slide-up">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-extrabold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#9DB8FF]" aria-hidden="true" />
                    ورود به کلاس
                  </p>
                  {canJoin && (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#4ADE9B]">
                      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-[#4ADE9B] opacity-70 animate-ping" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#4ADE9B]" />
                      </span>
                      اتاق فعال است
                    </span>
                  )}
                </div>

                {isOffline && (
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-warning/10 border border-warning/30">
                    <WifiOff className="w-4 h-4 text-[#FFC978] shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-[#FFD9A0] leading-6">
                      اتصال اینترنت قطع است. برای ورود به کلاس باید آنلاین باشید.
                    </p>
                  </div>
                )}

                {!session ? (
                  <div className="space-y-3" aria-hidden="true">
                    <div className="h-4 w-2/3 rounded-lg bg-white/[0.07] animate-pulse" />
                    <div className="h-4 w-1/2 rounded-lg bg-white/[0.07] animate-pulse" />
                    <div className="h-14 w-full rounded-2xl bg-white/[0.07] animate-pulse" />
                  </div>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {[
                        { label: "دسترسی شما به این جلسه تأیید شد", ok: true },
                        { label: "عضویت و نقش شما در کلاس تأیید شد", ok: true },
                        { label: canJoin ? "اتاق کلاس آماده‌ی ورود است" : "اتاق کلاس هنوز آماده نیست", ok: canJoin },
                        {
                          label:
                            session.totalParticipants < session.maxParticipants
                              ? "ظرفیت کلاس برای ورود شما آزاد است"
                              : "ظرفیت کلاس تکمیل است",
                          ok: session.totalParticipants < session.maxParticipants,
                        },
                      ].map((check) => (
                        <div key={check.label} className="flex items-center gap-2.5 text-xs">
                          {check.ok ? (
                            <span className="w-6 h-6 rounded-lg bg-[#4ADE9B]/12 flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-4 h-4 text-[#4ADE9B]" aria-hidden="true" />
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                              <Clock className="w-3.5 h-3.5 text-white/40" aria-hidden="true" />
                            </span>
                          )}
                          <span className={check.ok ? "text-white/90 font-medium" : "text-white/50"}>{check.label}</span>
                        </div>
                      ))}
                    </div>

                    {canJoin ? (
                      <div className="space-y-3">
                        <button type="button" onClick={handleEnter} className={`${PRIMARY_BTN} group relative w-full h-14 text-[15px] overflow-hidden`}>
                          <span
                            className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                            aria-hidden="true"
                          />
                          <span className="relative inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white/15">
                            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                          </span>
                          <span className="relative">ورود به کلاس آنلاین</span>
                          <ChevronLeft className="relative w-4 h-4 opacity-80 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                        </button>
                        <p className="text-[11px] text-white/45 text-center leading-6 flex items-center justify-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#4ADE9B]" aria-hidden="true" />
                          لینک ورود اختصاصی · اتصال امن و رمزنگاری‌شده
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="rounded-2xl bg-white/[0.045] border border-white/10 p-4 text-center">
                          <span className="inline-flex w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 items-center justify-center text-white/70 mb-2.5">
                            <Clock className="w-5 h-5" aria-hidden="true" />
                          </span>
                          <p className="text-sm font-bold text-white/90">
                            {session.status === "ended"
                              ? "این جلسه به پایان رسیده است"
                              : session.status === "cancelled"
                              ? "این جلسه لغو شده است"
                              : "کلاس هنوز آغاز نشده است"}
                          </p>
                          <p className="text-xs text-white/55 mt-1.5 leading-6">
                            {session.status === "ended"
                              ? "این جلسه پایان یافته است. در صورت برگزاری جلسه بعدی، از صفحه کلاس‌های آنلاین مطلع خواهید شد."
                              : session.status === "cancelled"
                              ? "این جلسه توسط مدرس یا مدیر آموزش لغو شده است."
                              : "به‌محض شروع جلسه توسط استاد، دکمه ورود به‌طور خودکار فعال می‌شود."}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={refreshState}
                          disabled={refreshing}
                          className="w-full h-11 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-bold text-white/85 inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                        >
                          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
                          بررسی مجدد وضعیت
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </aside>

            {/* Details + guide + honest BBB configuration notice */}
            <div className="order-3 lg:col-start-1 lg:row-start-2 space-y-4 sm:space-y-5">
              {bbbMode === "paramis_smart_room" && (
                <div className="flex items-start gap-3 p-4 rounded-[22px] bg-[#4C8DFF]/10 border border-[#4C8DFF]/25">
                  <span className="w-9 h-9 rounded-xl bg-[#4C8DFF]/15 text-[#9DB8FF] flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#CFE0FF]">حالت اتاق هوشمند پارامیس</p>
                    <p className="text-xs text-white/65 mt-1 leading-6">
                      سرور BigBlueButton واقعی در این محیط پیکربندی نشده است. این اتاق، تجربه کلاس پارامیس با
                      امضای امن سمت سرور، کنترل ظرفیت و حضور و غیاب خودکار است — نه جریان ویدیویی واقعی BBB.
                      برای اتصال واقعی، متغیرهای محیطی سرور BBB تنظیم شوند.
                    </p>
                  </div>
                </div>
              )}

              <section className="rounded-[26px] bg-white/[0.04] border border-white/10 p-5 sm:p-6">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2 mb-4">
                  <span className="w-8 h-8 rounded-xl bg-primary/20 text-[#9DB8FF] flex items-center justify-center">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  مشخصات جلسه
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  {metaItems.map((item) => (
                    <div
                      key={item.label}
                      className="p-3.5 rounded-2xl bg-white/[0.045] border border-white/[0.08] hover:border-white/[0.16] transition-colors min-w-0"
                    >
                      <div className="w-8 h-8 rounded-xl bg-primary/20 text-[#9DB8FF] flex items-center justify-center mb-2.5">
                        <item.icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <p className="text-[10px] font-bold text-white/45 mb-0.5">{item.label}</p>
                      <p className="text-xs font-bold text-white/90 leading-6 break-words">{item.value}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-[26px] bg-white/[0.04] border border-white/10 p-5 sm:p-6">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2 mb-4">
                  <span className="w-8 h-8 rounded-xl bg-primary/20 text-[#9DB8FF] flex items-center justify-center">
                    <Info className="w-4 h-4" aria-hidden="true" />
                  </span>
                  نکته‌های ورود به کلاس
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {guideItems.map((g) => (
                    <div key={g.title} className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                      <span className="w-9 h-9 rounded-xl bg-white/[0.07] border border-white/10 text-[#9DB8FF] flex items-center justify-center shrink-0">
                        <g.icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white/90">{g.title}</p>
                        <p className="text-[11px] text-white/55 leading-6 mt-0.5">{g.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* ACTIVE CLASSROOM                                                    */
  /* ------------------------------------------------------------------ */
  // Real BigBlueButton room: immersive, edge-to-edge layout (mobile-first).
  if (externalUrl) {
    const roleLabel = roomRole === "moderator" ? "مدیر جلسه" : "شرکت‌کننده";
    const headerBtn =
      "inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-bold active:scale-95 disabled:opacity-60 transition-all duration-150 shrink-0";
    return (
      <div ref={stageRef} className="fixed inset-0 bg-[#060D1F] text-white flex flex-col overflow-hidden">
        {!isFullscreen && (
          <header className="relative z-20 shrink-0 pt-[env(safe-area-inset-top)] bg-[#0B1630]/95 backdrop-blur-xl border-b border-white/10">
            <div className="h-12 sm:h-14 px-2.5 sm:px-4 flex items-center gap-2 sm:gap-2.5">
              <ParamisLogo dark size={30} showText={false} />
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#4ADE9B] opacity-60 animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4ADE9B]" />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-[12.5px] sm:text-sm font-bold truncate leading-5">{session?.title ?? "کلاس آنلاین"}</h1>
                <p className="text-[10px] sm:text-[11px] text-white/50 truncate leading-4">
                  {session?.classTitle ?? "پارامیس LMS"} · {roleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleFullscreen}
                title="نمایش تمام‌صفحه"
                aria-label="نمایش تمام‌صفحه"
                className={`${headerBtn} w-10 px-0 bg-white/[0.06] border border-white/10 text-white/80 hover:text-white hover:bg-white/[0.12]`}
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
              </button>
              {roomRole === "moderator" && (
                <button
                  type="button"
                  onClick={() => setDialog("end")}
                  title="پایان کلاس برای همه شرکت‌کنندگان"
                  aria-label="پایان کلاس برای همه شرکت‌کنندگان"
                  className={`${headerBtn} w-10 px-0 sm:w-auto sm:px-3.5 bg-white/[0.06] border border-danger/40 text-[#FF9BA6] hover:bg-danger/15`}
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span className="hidden sm:inline">پایان کلاس</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDialog("leave")}
                title="خروج از کلاس"
                aria-label="خروج از کلاس"
                className={`${headerBtn} w-10 px-0 sm:w-auto sm:px-3.5 bg-danger hover:bg-danger-deep text-white shadow-[0_8px_20px_-8px_rgba(239,68,68,.85)]`}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            </div>
          </header>
        )}

        <div className="relative flex-1 min-h-0">
          <iframe
            key={iframeKey}
            src={externalUrl}
            title={session?.title ?? "کلاس آنلاین"}
            allow="camera; microphone; display-capture; fullscreen; autoplay; clipboard-write; speaker-selection"
            allowFullScreen
            onLoad={() => {
              setIframeLoaded(true);
              setSlowLoad(false);
            }}
            className="absolute inset-0 w-full h-full border-0 bg-[#060D1F]"
          />

          {/* Loading overlay (fades out once the BBB client has loaded) */}
          <div
            aria-hidden={iframeLoaded}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 bg-[#060D1F] px-6 text-center transition-opacity duration-500"
            style={{ opacity: iframeLoaded ? 0 : 1, pointerEvents: iframeLoaded ? "none" : "auto" }}
          >
            <div className="relative">
              <div className="absolute inset-0 rounded-[22px] bg-primary/35 blur-2xl animate-pulse" aria-hidden="true" />
              <div className="relative w-16 h-16 rounded-[22px] bg-white/[0.06] border border-white/15 flex items-center justify-center">
                <ParamisMark size={34} accent="#2347E8" />
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold">در حال اتصال به اتاق کلاس...</p>
              <p className="text-xs text-white/55 max-w-xs truncate">{session?.title}</p>
            </div>
            <div className="h-1.5 w-56 max-w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full w-full rounded-full bg-gradient-to-l from-[#2347E8] to-[#4C8DFF]"
                style={{ animation: "px-indeterminate 1.3s ease-in-out infinite" }}
              />
            </div>
            {slowLoad && (
              <div className="space-y-3 anim-fade">
                <p className="text-xs text-white/60 leading-6 max-w-xs">
                  اتصال کمی طول کشیده است. اگر پنجره مرورگر اجازه دسترسی به میکروفون یا دوربین را پرسید، آن را
                  تأیید کنید.
                </p>
                <button
                  type="button"
                  onClick={reloadIframe}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-white/[0.07] border border-white/12 hover:bg-white/[0.13] text-xs font-bold text-white/90 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  تلاش مجدد
                </button>
              </div>
            )}
          </div>

          {isOffline && (
            <div className="absolute top-3 inset-x-3 z-20 mx-auto max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[#3B2A0B]/95 border border-warning/40 text-[#FFD9A0] shadow-xl anim-slide-up">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs leading-6">اتصال اینترنت قطع شد. پس از برقراری مجدد، کلاس به‌طور خودکار ادامه پیدا می‌کند.</p>
            </div>
          )}

          {notice && (
            <div className="absolute bottom-4 inset-x-4 z-20 mx-auto max-w-md flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#3B2A0B]/95 border border-warning/40 text-[#FFD9A0] text-xs font-medium shadow-xl anim-slide-up">
              <span className="leading-6">{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="بستن پیام"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              className="absolute top-[calc(env(safe-area-inset-top)+10px)] left-3 z-30 inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-black/60 backdrop-blur border border-white/15 text-white/90 text-[11px] font-bold hover:bg-black/75 transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              خروج از تمام‌صفحه
            </button>
          )}
        </div>

        {leaveDialog}
        {endDialog}
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* SMART ROOM FALLBACK                                                 */
  /* ------------------------------------------------------------------ */
  const currentSlide = SLIDES[slideIdx];
  const occupancyPct = session
    ? Math.min(100, Math.round((session.totalParticipants / Math.max(1, session.maxParticipants)) * 100))
    : 0;
  const ctrlBase =
    "px-3.5 h-11 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-all duration-150 shrink-0";

  return (
    <div
      ref={stageRef}
      className="h-[100dvh] bg-[#060D1F] text-white flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
    >
      <header className="shrink-0 pt-[env(safe-area-inset-top)] bg-[#0B1630]/95 backdrop-blur-xl border-b border-white/10">
        <div className="h-14 px-3 sm:px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ParamisLogo dark size={30} showText={false} />
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-bold truncate">{session?.title}</h1>
              <p className="text-[10px] text-white/45 truncate">
                {session?.classTitle} ·{" "}
                <span className="text-[#9DB8FF] font-bold">
                  {roomRole === "moderator" ? "مدیر جلسه (Moderator)" : "شرکت‌کننده (Attendee)"}
                </span>
                {checksum && <span className="hidden md:inline font-mono ms-2">· sig:{checksum}</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl bg-white/[0.06] border border-white/10 text-white/85 text-xs font-bold">
              <Users className="w-3.5 h-3.5 text-[#4ADE9B]" aria-hidden="true" />
              <span className="tabular-nums">
                {formatNumber(session?.totalParticipants ?? 1)}/{formatNumber(session?.maxParticipants ?? 50)}
              </span>
            </span>
            <button
              type="button"
              onClick={toggleFullscreen}
              title="نمایش تمام‌صفحه"
              aria-label="نمایش تمام‌صفحه"
              className={`${ctrlBase} w-9 h-9 px-0 bg-white/[0.06] border border-white/10 text-white/80 hover:text-white hover:bg-white/[0.12]`}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" aria-hidden="true" /> : <Maximize2 className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Side panel: chat & participants */}
        <aside className="hidden md:flex w-80 bg-[#0B1630]/70 border-e border-white/10 flex-col shrink-0">
          <div className="grid grid-cols-2 border-b border-white/10 text-xs font-bold">
            <button
              type="button"
              onClick={() => setSideTab("chat")}
              className={`py-3 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sideTab === "chat" ? "text-[#9DB8FF] border-b-2 border-[#4C8DFF] bg-white/[0.04]" : "text-white/45 hover:text-white/70"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              گفت‌وگو
            </button>
            <button
              type="button"
              onClick={() => setSideTab("users")}
              className={`py-3 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sideTab === "users" ? "text-[#9DB8FF] border-b-2 border-[#4C8DFF] bg-white/[0.04]" : "text-white/45 hover:text-white/70"
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              حاضرین ({formatNumber(session?.totalParticipants ?? 1)})
            </button>
          </div>

          {sideTab === "chat" ? (
            <>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl text-xs ${
                      m.role === "system" ? "bg-primary/15 border border-primary/25 text-[#C7D4FF]" : "bg-white/[0.06] text-white/90"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-white/40 mb-1">
                      <span className="font-bold text-white/70">{m.sender}</span>
                      <span>{m.time}</span>
                    </div>
                    <p className="leading-relaxed">{m.text}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendChat} className="p-3 border-t border-white/10 flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="پیام خود را بنویسید..."
                  aria-label="متن پیام گفت‌وگو"
                  className="flex-1 px-3 h-11 rounded-xl bg-white/[0.07] border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4C8DFF] transition-colors"
                />
                <button
                  type="submit"
                  aria-label="ارسال پیام"
                  className="w-11 h-11 rounded-xl bg-[#2347E8] hover:bg-[#1A37C2] text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="p-3 rounded-2xl bg-white/[0.05] space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-white/55">اشغال ظرفیت اتاق</span>
                  <span className="font-bold text-[#4ADE9B] tabular-nums">{formatNumber(occupancyPct)}٪</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#4ADE9B] transition-[width] duration-500" style={{ width: `${occupancyPct}%` }} />
                </div>
              </div>
              {participants.map((p) => (
                <div key={p.userId} className="px-3 py-2.5 rounded-xl bg-white/[0.04] flex items-center justify-between text-xs">
                  <span className="font-medium text-white/85">{p.fullName}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${p.isCurrentlyInRoom ? "bg-[#4ADE9B]" : "bg-white/20"}`}
                    aria-label={p.isCurrentlyInRoom ? "آنلاین" : "آفلاین"}
                  />
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Stage */}
        <section className="flex-1 flex flex-col p-3 sm:p-4 gap-3 min-w-0 overflow-y-auto">
          {notice && (
            <div className="px-4 py-2.5 rounded-2xl bg-warning/10 border border-warning/30 text-[#FFD9A0] text-xs font-medium flex items-center justify-between gap-3 anim-slide-up">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="بستن پیام"
                className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {bbbMode === "paramis_smart_room" && (
            <div className="px-4 py-3 rounded-2xl bg-white/[0.05] border border-white/10 text-white/75 text-xs leading-6">
              سرور کلاس آنلاین هنوز متصل نشده است. لطفاً به مدیر آموزشگاه اطلاع دهید.
            </div>
          )}

          {/* Presentation canvas */}
          <div className="flex-1 rounded-[26px] bg-surface text-ink p-5 sm:p-12 flex flex-col justify-between shadow-[var(--shadow-xl)] min-h-[320px]">
            <div className="flex items-center justify-between gap-3 text-xs text-ink-2 border-b border-divider pb-4">
              <span className="font-bold text-primary truncate">{session?.courseTitle}</span>
              <span className="shrink-0">
                اسلاید {formatNumber(currentSlide.num)} از {formatNumber(SLIDES.length)} ·{" "}
                {screenShare ? "اشتراک‌گذاری صفحه فعال" : "تخته و ارائه"}
              </span>
            </div>

            <div className="my-6 space-y-5 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">{currentSlide.title}</h2>
              <ul className="space-y-3 text-sm sm:text-base text-body">
                {currentSlide.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary mt-2 shrink-0" aria-hidden="true" />
                    <span className="leading-7">{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-divider">
              <span className="text-xs text-ink-2 truncate">
                مدرس ارائه‌دهنده: <strong className="text-ink">{session?.instructorName ?? "—"}</strong>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  disabled={slideIdx === 0}
                  aria-label="اسلاید قبلی"
                  className="w-10 h-10 rounded-xl bg-fill hover:bg-fill-hover disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
                  disabled={slideIdx === SLIDES.length - 1}
                  aria-label="اسلاید بعدی"
                  className="w-10 h-10 rounded-xl bg-fill hover:bg-fill-hover disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="min-h-16 rounded-[24px] bg-[#0B1630]/95 border border-white/10 px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 shrink-0 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                aria-pressed={micOn}
                className={`${ctrlBase} ${
                  micOn ? "bg-[#16A36B] text-white" : "bg-white/[0.07] text-white/75 hover:bg-white/[0.13]"
                }`}
              >
                {micOn ? <Mic className="w-4 h-4" aria-hidden="true" /> : <MicOff className="w-4 h-4" aria-hidden="true" />}
                <span className="hidden sm:inline">{micOn ? "میکروفون باز" : "میکروفون بسته"}</span>
              </button>
              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                aria-pressed={camOn}
                className={`${ctrlBase} ${
                  camOn ? "bg-[#2347E8] text-white" : "bg-white/[0.07] text-white/75 hover:bg-white/[0.13]"
                }`}
              >
                {camOn ? <Video className="w-4 h-4" aria-hidden="true" /> : <VideoOff className="w-4 h-4" aria-hidden="true" />}
                <span className="hidden sm:inline">{camOn ? "دوربین روشن" : "دوربین خاموش"}</span>
              </button>
              <button
                type="button"
                onClick={() => setHandRaised((v) => !v)}
                aria-pressed={handRaised}
                className={`${ctrlBase} ${
                  handRaised ? "bg-warning text-[#1B1300]" : "bg-white/[0.07] text-white/75 hover:bg-white/[0.13]"
                }`}
              >
                <Hand className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">درخواست صحبت</span>
              </button>
              {roomRole === "moderator" && (
                <button
                  type="button"
                  onClick={() => setScreenShare((v) => !v)}
                  aria-pressed={screenShare}
                  className={`${ctrlBase} ${
                    screenShare ? "bg-[#4C8DFF] text-white" : "bg-white/[0.07] text-white/75 hover:bg-white/[0.13]"
                  }`}
                >
                  <MonitorUp className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">اشتراک صفحه</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDialog("leave")}
                className={`${ctrlBase} bg-white/[0.07] hover:bg-white/[0.13] text-white/90`}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                خروج و ثبت حضور
              </button>
              {roomRole === "moderator" && (
                <button
                  type="button"
                  onClick={() => setDialog("end")}
                  className={`${ctrlBase} bg-danger hover:bg-danger-deep text-white`}
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span className="hidden sm:inline">پایان جلسه</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {leaveDialog}
      {endDialog}
    </div>
  );
}

export default function ClassroomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-[#060D1F] text-white flex flex-col items-center justify-center gap-4 px-4">
          <ParamisLogo dark />
          <div className="h-1.5 w-48 max-w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full w-full rounded-full bg-gradient-to-l from-[#2347E8] to-[#4C8DFF]"
              style={{ animation: "px-indeterminate 1.3s ease-in-out infinite" }}
            />
          </div>
          <p className="text-sm text-white/60">در حال آماده‌سازی اتاق کلاس آنلاین...</p>
        </div>
      }
    >
      <ClassroomInner />
    </Suspense>
  );
}
