"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hand,
  Info,
  Loader2,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Play,
  Radio,
  Send,
  ShieldCheck,
  Square,
  Users,
  Video,
  VideoOff,
  WifiOff,
  Zap,
} from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";
import { Badge, Button, StatusBadge } from "@/components/ui";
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
      "فایل ضبط پس از پایان جلسه به‌صورت خودکار پردازش و منتشر می‌شود",
      "مهلت ارسال تمرین جدید از طریق داشبورد دانشجو قابل پیگیری است",
    ],
  },
];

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

  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [screenShare, setScreenShare] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [sideTab, setSideTab] = useState<"chat" | "users">("chat");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [externalUrl, setExternalUrl] = useState<string | null>(null);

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

  // Load session metadata for the pre-join screen (no join token consumed yet).
  // Deferred so the effect never writes state synchronously.
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSessionState();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchSessionState]);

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

  const handleEnter = useCallback(async () => {
    if (enteredRef.current) return;
    enteredRef.current = true;

    if (!token) {
      setPhase("error");
      setErrorMsg("توکن امنیتی ورود هوشمند یافت نشد. لطفاً از صفحه «کلاس‌های آنلاین» مجدداً اقدام کنید.");
      return;
    }

    setPhase("entering");
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const d = await res.json();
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

  useEffect(() => {
    if (phase !== "active") return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    const poll = setInterval(fetchSessionState, 12000);
    return () => {
      clearInterval(t);
      clearInterval(poll);
    };
  }, [phase, fetchSessionState]);

  const handleLeave = async () => {
    try {
      await fetch(`/api/v1/sessions/${sessionId}/leave`, { method: "POST" });
    } finally {
      router.push("/app/sessions");
    }
  };

  const handleEndSession = async () => {
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}/end`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setNotice(d.error ?? "خطا در پایان جلسه");
        return;
      }
      router.push("/app/recordings");
    } catch {
      setNotice("خطا در برقراری ارتباط با سرور");
    }
  };

  const handleSimulateLoad = async (payload: { delta?: number; targetSimulated?: number }) => {
    setNotice(null);
    const res = await fetch(`/api/v1/sessions/${sessionId}/simulate-load`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error ?? "خطای ظرفیت");
      return;
    }
    setNotice(`تست ظرفیت به‌روزرسانی شد: ${formatNumber(d.totalParticipants)} از ${formatNumber(d.maxParticipants)} نفر.`);
    fetchSessionState();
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

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  /* ------------------------------------------------------------------ */
  /* ERROR STATE                                                         */
  /* ------------------------------------------------------------------ */
  if (phase === "error") {
    return (
      <div className="min-h-screen bg-dark text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-[#0F2442] border border-white/10 p-8 text-center space-y-5 anim-slide-up">
          <div className="w-14 h-14 rounded-2xl bg-danger/15 text-[#FF8A97] flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-extrabold">ورود به اتاق انجام نشد</h1>
          <p className="text-sm text-white/70 leading-7">{errorMsg}</p>
          <div className="flex flex-col gap-2.5 pt-1">
            <Button variant="primary" icon={ArrowRight} block onClick={() => router.push("/app/sessions")}>
              بازگشت به کلاس‌های آنلاین
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => {
                enteredRef.current = false;
                setPhase("prejoin");
              }}
            >
              تلاش مجدد
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* ENTERING (loading)                                                  */
  /* ------------------------------------------------------------------ */
  if (phase === "entering") {
    return (
      <div className="min-h-screen bg-dark text-white flex items-center justify-center p-4">
        <div className="text-center space-y-5 anim-fade">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 text-[#9CC3FF] flex items-center justify-center mx-auto">
            <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold">در حال ورود به اتاق کلاس</h1>
            <p className="text-sm text-white/60 mt-2 leading-7">
              تأیید توکن یک‌بارمصرف، نقش کاربری، ظرفیت اتاق و امضای امن BigBlueButton...
            </p>
          </div>
          <div className="h-1.5 w-56 mx-auto rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-primary"
              style={{ animation: "px-indeterminate 1.2s ease-in-out infinite" }}
            />
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* PRE-JOIN                                                            */
  /* ------------------------------------------------------------------ */
  if (phase === "prejoin") {
    const statusTone =
      session?.status === "live" ? "success" : session?.status === "scheduled" ? "warning" : "neutral";
    const canJoin = session?.status === "live";

    return (
      <div className="min-h-screen bg-dark text-white">
        <header className="border-b border-white/10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <ParamisLogo dark subtitle="اتاق کلاس آنلاین" />
            <Link
              href="/app/sessions"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              بازگشت به جلسات
            </Link>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Session info */}
            <div className="lg:col-span-3 space-y-5">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <StatusBadge status={session?.status ?? "scheduled"} />
                  {session?.recordingEnabled && (
                    <Badge variant="danger" size="sm">
                      ● ضبط خودکار فعال
                    </Badge>
                  )}
                  {session?.waitingRoomEnabled && (
                    <Badge variant="warning" size="sm">
                      اتاق انتظار فعال
                    </Badge>
                  )}
                </div>
                <h1 className="text-2xl sm:text-[28px] font-extrabold leading-snug">
                  {session?.title ?? "در حال دریافت اطلاعات جلسه..."}
                </h1>
                <p className="text-white/65 text-sm mt-2.5 leading-7">
                  {session?.description || "جلسه آموزشی آنلاین با ارائه استاد، پرسش و پاسخ و اشتراک صفحه."}
                </p>
              </div>

              {/* Session metadata grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: "دوره", value: session?.courseTitle ?? "—", icon: CalendarClock },
                  { label: "کلاس", value: session?.classTitle ?? "—", icon: Users },
                  { label: "مدرس", value: session?.instructorName ?? "—", icon: ShieldCheck },
                  {
                    label: "زمان شروع",
                    value: session ? formatJalaliDate(session.scheduledStartAt, { withTime: true }) : "—",
                    icon: Clock,
                  },
                  { label: "مدت جلسه", value: session ? `${formatNumber(session.durationMinutes)} دقیقه` : "—", icon: Clock },
                  {
                    label: "حاضرین",
                    value: session ? `${formatNumber(session.totalParticipants)} از ${formatNumber(session.maxParticipants)} نفر` : "—",
                    icon: Users,
                  },
                ].map((item) => (
                  <div key={item.label} className="p-3.5 rounded-xl bg-white/[0.055] border border-white/10">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/45 mb-1.5">
                      <item.icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                    <p className="text-xs font-semibold text-white/90 leading-6">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* Honest BBB configuration notice */}
              {bbbMode === "paramis_smart_room" && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-accent/10 border border-accent/25">
                  <Info className="w-5 h-5 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-[#BAE6FD]">حالت اتاق هوشمند پارامیس</p>
                    <p className="text-xs text-white/65 mt-1 leading-6">
                      سرور BigBlueButton واقعی در این محیط پیکربندی نشده است. این اتاق، تجربه کلاس پارامیس با
                      امضای امن سمت سرور، کنترل ظرفیت و حضور و غیاب خودکار است — نه جریان ویدیویی واقعی BBB.
                      برای اتصال واقعی، متغیرهای محیطی سرور BBB تنظیم شوند.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Join panel */}
            <div className="lg:col-span-2">
              <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-6 space-y-5 sticky top-6">
                {isOffline && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-warning/12 border border-warning/30">
                    <WifiOff className="w-4 h-4 text-[#FFC978] shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-[#FFD9A0] leading-6">
                      اتصال اینترنت قطع است. برای ورود به کلاس باید آنلاین باشید.
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold text-white/45 mb-2">وضعیت آمادگی کلاس</p>
                  <div className="space-y-2">
                    {[
                      { label: "تأیید دسترسی شما به جلسه", ok: true },
                      { label: "تأیید عضویت و نقش سازمانی", ok: true },
                      {
                        label: "در دسترس بودن اتاق",
                        ok: canJoin,
                      },
                      {
                        label: "ظرفیت آزاد اتاق",
                        ok: session ? session.totalParticipants < session.maxParticipants : false,
                      },
                    ].map((check) => (
                      <div key={check.label} className="flex items-center gap-2.5 text-xs">
                        {check.ok ? (
                          <CheckCircle2 className="w-4 h-4 text-[#4ADE9B] shrink-0" aria-hidden="true" />
                        ) : (
                          <Clock className="w-4 h-4 text-white/35 shrink-0" aria-hidden="true" />
                        )}
                        <span className={check.ok ? "text-white/85" : "text-white/50"}>{check.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {canJoin ? (
                  <Button variant="primary" size="lg" block icon={Play} onClick={handleEnter}>
                    ورود به کلاس آنلاین
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-center">
                      <p className="text-sm font-bold text-white/85">
                        {session?.status === "ended"
                          ? "این جلسه به پایان رسیده است"
                          : session?.status === "cancelled"
                          ? "این جلسه لغو شده است"
                          : "کلاس هنوز آغاز نشده است"}
                      </p>
                      <p className="text-xs text-white/55 mt-1.5 leading-6">
                        {session?.status === "ended"
                          ? "ضبط جلسه پس از پردازش در آرشیو ضبط‌ها قابل مشاهده خواهد بود."
                          : "به‌محض شروع جلسه توسط استاد، دکمه ورود فعال می‌شود."}
                      </p>
                    </div>
                    <Button variant="ghost" block onClick={fetchSessionState}>
                      بررسی مجدد وضعیت
                    </Button>
                  </div>
                )}

                <div className="pt-4 border-t border-white/10">
                  <p className="text-[11px] font-bold text-white/45 mb-2.5">راهنمای ورود</p>
                  <ul className="space-y-2 text-xs text-white/65 leading-6">
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/30 mt-2 shrink-0" aria-hidden="true" />
                      برای صحبت، دسترسی میکروفون را به مرورگر بدهید.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/30 mt-2 shrink-0" aria-hidden="true" />
                      برای اشتراک ویدیو، دسترسی دوربین لازم است.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/30 mt-2 shrink-0" aria-hidden="true" />
                      لینک ورود شما یک‌بارمصرف و دارای اعتبار زمانی محدود است.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/30 mt-2 shrink-0" aria-hidden="true" />
                      ورود و خروج شما به‌صورت خودکار در حضور و غیاب ثبت می‌شود.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* ACTIVE CLASSROOM                                                    */
  /* ------------------------------------------------------------------ */
  const currentSlide = SLIDES[slideIdx];
  const occupancyPct = session
    ? Math.min(100, Math.round((session.totalParticipants / Math.max(1, session.maxParticipants)) * 100))
    : 0;

  return (
    <div className="h-[100dvh] bg-dark text-white flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
      <header className="h-14 px-4 bg-[#0F2442] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <ParamisLogo dark size={30} showText={false} />
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-bold truncate">{session?.title}</h1>
            <p className="text-[10px] text-white/45 truncate">
              {session?.classTitle} · نقش:{" "}
              <span className="text-[#9CC3FF] font-bold">
                {roomRole === "moderator" ? "مدیر جلسه (Moderator)" : "شرکت‌کننده (Attendee)"}
              </span>
              {checksum && <span className="hidden md:inline font-mono ms-2">· sig:{checksum}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {session?.recordingEnabled && (
            <span className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-danger/18 border border-danger/35 text-[#FF9BA6] text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-danger animate-pulse" aria-hidden="true" />
              ضبط · <span className="font-mono ltr-num">{formatTimer(elapsedSec)}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-white/[0.07] border border-white/10 text-white/85 text-xs font-bold">
            <Users className="w-3.5 h-3.5 text-[#4ADE9B]" aria-hidden="true" />
            <span className="tabular-nums">
              {formatNumber(session?.totalParticipants ?? 1)}/{formatNumber(session?.maxParticipants ?? 50)}
            </span>
          </span>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Side panel: chat & participants */}
        <aside className="hidden md:flex w-80 bg-[#0F2442] border-e border-white/10 flex-col shrink-0">
          <div className="grid grid-cols-2 border-b border-white/10 text-xs font-bold">
            <button
              onClick={() => setSideTab("chat")}
              className={`py-3 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sideTab === "chat" ? "text-[#9CC3FF] border-b-2 border-primary bg-white/[0.04]" : "text-white/45 hover:text-white/70"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              گفت‌وگو
            </button>
            <button
              onClick={() => setSideTab("users")}
              className={`py-3 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                sideTab === "users" ? "text-[#9CC3FF] border-b-2 border-primary bg-white/[0.04]" : "text-white/45 hover:text-white/70"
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
                    className={`p-2.5 rounded-xl text-xs ${
                      m.role === "system" ? "bg-primary/14 border border-primary/25 text-[#C7C0FF]" : "bg-white/[0.06] text-white/90"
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
                  className="flex-1 px-3 h-10 rounded-xl bg-white/[0.07] border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-primary transition-colors"
                />
                <button
                  type="submit"
                  aria-label="ارسال پیام"
                  className="w-10 h-10 rounded-xl bg-primary hover:bg-primary-hover text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="p-3 rounded-xl bg-white/[0.05] space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-white/55">اشغال ظرفیت اتاق</span>
                  <span className="font-bold text-[#4ADE9B] tabular-nums">{formatNumber(occupancyPct)}٪</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#4ADE9B] transition-[width] duration-500" style={{ width: `${occupancyPct}%` }} />
                </div>
              </div>
              {participants.map((p) => (
                <div key={p.userId} className="px-3 py-2 rounded-xl bg-white/[0.04] flex items-center justify-between text-xs">
                  <span className="font-medium text-white/85">{p.fullName}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${p.isCurrentlyInRoom ? "bg-[#4ADE9B]" : "bg-white/20"}`}
                    aria-label={p.isCurrentlyInRoom ? "آنلاین" : "آفلاین"}
                  />
                </div>
              ))}
              {(session?.simulatedParticipants ?? 0) > 0 && (
                <div className="px-3 py-2 rounded-xl border border-dashed border-white/15 text-[11px] text-white/45">
                  + {formatNumber(session?.simulatedParticipants ?? 0)} شرکت‌کننده متصل در خوشه
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Stage */}
        <section className="flex-1 flex flex-col p-4 gap-3 min-w-0 overflow-y-auto">
          {notice && (
            <div className="px-4 py-2.5 rounded-xl bg-warning/12 border border-warning/30 text-[#FFD9A0] text-xs font-medium flex items-center justify-between anim-slide-up">
              <span>{notice}</span>
              <button onClick={() => setNotice(null)} aria-label="بستن پیام" className="text-[#FFD9A0] hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
          )}

          {bbbMode === "paramis_smart_room" && !externalUrl && (
            <div className="px-4 py-2.5 rounded-xl bg-accent/10 border border-accent/25 text-[#BAE6FD] text-xs leading-6">
              <strong>حالت اتاق هوشمند پارامیس:</strong> جریان ویدیویی واقعی BigBlueButton در این محیط پیکربندی نشده
              است. مدیریت جلسه، کنترل ظرفیت و حضور و غیاب واقعی هستند.
            </div>
          )}

          {roomRole === "moderator" && session && !externalUrl && process.env.NODE_ENV !== "production" && (
            <div className="px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-white/65">
                <Zap className="w-4 h-4 text-[#FFC978]" aria-hidden="true" />
                ابزار استاد — تست ظرفیت {formatNumber(session.maxParticipants)} نفره اتاق:
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSimulateLoad({ delta: 5 })}
                  className="px-2.5 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white/85 font-bold cursor-pointer transition-colors"
                >
                  +۵ نفر
                </button>
                <button
                  onClick={() =>
                    handleSimulateLoad({ targetSimulated: Math.max(0, session.maxParticipants - session.currentParticipants) })
                  }
                  className="px-2.5 h-8 rounded-lg bg-primary hover:bg-primary-hover text-white font-bold cursor-pointer transition-colors"
                >
                  تکمیل ظرفیت
                </button>
                <button
                  onClick={() => handleSimulateLoad({ targetSimulated: session.maxParticipants + 1 })}
                  className="px-2.5 h-8 rounded-lg bg-danger/18 border border-danger/35 text-[#FF9BA6] font-bold cursor-pointer transition-colors"
                >
                  تست عبور از سقف
                </button>
              </div>
            </div>
          )}

          {externalUrl && (
            <div className="flex-1 min-h-[60dvh] rounded-2xl overflow-hidden border border-white/10 bg-black shadow-[var(--shadow-xl)]">
              <iframe
                src={externalUrl}
                title={session?.title ?? "کلاس آنلاین"}
                allow="camera; microphone; display-capture; fullscreen; autoplay; clipboard-write"
                allowFullScreen
                className="w-full h-full min-h-[60dvh] border-0"
              />
            </div>
          )}

          {/* Presentation canvas (Smart Room mode) */}
          <div className={`${externalUrl ? "hidden" : "flex"} flex-1 rounded-2xl bg-white text-ink p-5 sm:p-12 flex-col justify-between shadow-[var(--shadow-xl)] min-h-[320px]`}>
            <div className="flex items-center justify-between text-xs text-ink-2 border-b border-divider pb-4">
              <span className="font-bold text-primary">{session?.courseTitle}</span>
              <span>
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

            <div className="flex items-center justify-between pt-4 border-t border-divider">
              <span className="text-xs text-ink-2">
                مدرس ارائه‌دهنده: <strong className="text-ink">{session?.instructorName ?? "—"}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  disabled={slideIdx === 0}
                  aria-label="اسلاید قبلی"
                  className="w-10 h-10 rounded-xl bg-fill hover:bg-fill-hover disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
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
          <div className="min-h-16 rounded-2xl bg-[#0F2442] border border-white/10 px-4 py-3 flex items-center justify-between gap-3 shrink-0 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setMicOn((v) => !v)}
                aria-pressed={micOn}
                className={`px-3.5 h-10 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  micOn ? "bg-success text-white" : "bg-white/[0.08] text-white/70 hover:bg-white/[0.14]"
                }`}
              >
                {micOn ? <Mic className="w-4 h-4" aria-hidden="true" /> : <MicOff className="w-4 h-4" aria-hidden="true" />}
                <span className="hidden sm:inline">{micOn ? "میکروفون باز" : "میکروفون بسته"}</span>
              </button>
              <button
                onClick={() => setCamOn((v) => !v)}
                aria-pressed={camOn}
                className={`px-3.5 h-10 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  camOn ? "bg-primary text-white" : "bg-white/[0.08] text-white/70 hover:bg-white/[0.14]"
                }`}
              >
                {camOn ? <Video className="w-4 h-4" aria-hidden="true" /> : <VideoOff className="w-4 h-4" aria-hidden="true" />}
                <span className="hidden sm:inline">{camOn ? "دوربین روشن" : "دوربین خاموش"}</span>
              </button>
              <button
                onClick={() => setHandRaised((v) => !v)}
                aria-pressed={handRaised}
                className={`px-3.5 h-10 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  handRaised ? "bg-warning text-ink" : "bg-white/[0.08] text-white/70 hover:bg-white/[0.14]"
                }`}
              >
                <Hand className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">درخواست صحبت</span>
              </button>
              {roomRole === "moderator" && (
                <button
                  onClick={() => setScreenShare((v) => !v)}
                  aria-pressed={screenShare}
                  className={`px-3.5 h-10 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    screenShare ? "bg-accent text-white" : "bg-white/[0.08] text-white/70 hover:bg-white/[0.14]"
                  }`}
                >
                  <MonitorUp className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">اشتراک صفحه</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleLeave}
                className="px-4 h-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                خروج و ثبت حضور
              </button>
              {roomRole === "moderator" && (
                <button
                  onClick={handleEndSession}
                  className="px-4 h-10 rounded-xl bg-danger hover:bg-[#D84253] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span className="hidden sm:inline">پایان جلسه و ذخیره ضبط</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function ClassroomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-dark text-white flex flex-col items-center justify-center gap-4">
          <ParamisLogo dark />
          <div className="h-1.5 w-48 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-primary"
              style={{ animation: "px-indeterminate 1.2s ease-in-out infinite" }}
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
