"use client";
import { JalaliDateTimePicker, toLocalString } from "@/components/JalaliDateTimePicker";
import { TimePicker } from "@/components/TimePicker";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Clock,
  MonitorPlay,
  Plus,
  Radio,
  ShieldCheck,
  Users,
  Video,
  Zap,
} from "lucide-react";
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionHeader,
  Select,
  SkeletonCard,
  StatusBadge,
  Tabs,
  ToastBanner,
} from "@/components/ui";
import { useWorkspace } from "@/components/AppShell";
import { SessionAccessEditor, cleanGuestFields, type AccessValue } from "@/components/sessions/SessionAccessEditor";
import { SessionShareModal } from "@/components/sessions/SessionShareModal";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface SessionItem {
  id: string;
  classId: string;
  classTitle: string;
  courseTitle: string;
  instructorName: string | null;
  title: string;
  description: string;
  scheduledStartAt: string;
  durationMinutes: number;
  status: string;
  maxParticipants: number;
  totalParticipants: number;
  peakParticipants: number;
  recordingEnabled: boolean;
  waitingRoomEnabled: boolean;
  bbbMeetingId: string;
  bbbNode: string;
  accessMode: "enrolled" | "guest" | "both";
  publicCode: string | null;
  guestFields: AccessValue["guestFields"];
  hasPasscode: boolean;
}

interface CapacityInfo {
  activeLiveRooms: number;
  maxConcurrentRooms: number;
  remainingRooms: number;
  maxParticipantsPerRoom: number;
  totalCurrentParticipants: number;
  totalTheoreticalCapacity: number;
  bbbNodeHost: string;
}

const STATUS_TABS = [
  { id: "all", label: "همه جلسات" },
  { id: "live", label: "در حال برگزاری" },
  { id: "scheduled", label: "زمان‌بندی‌شده" },
  { id: "ended", label: "پایان‌یافته" },
];

export default function SessionsPage() {
  const { me, refreshMe } = useWorkspace();
  const router = useRouter();
  const role = me?.activeMembership?.role ?? "student";
  const recordingFlag = me?.features?.recording === true;
  const canCreate = hasPermission(role, "sessions:create");
  const canModerate = hasPermission(role, "sessions:moderate");

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [capacity, setCapacity] = useState<CapacityInfo | null>(null);
  const [classesList, setClassesList] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState("all");
  const [openCreate, setOpenCreate] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState<SessionItem | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);

  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [maxParticipants, setMaxParticipants] = useState(50);
  const [recordingEnabled, setRecordingEnabled] = useState(true);
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  // Next round hour, in the user's local time (not UTC).
  const defaultStart = () => {
    const d = new Date(Date.now() + 3600 * 1000);
    d.setMinutes(0, 0, 0);
    return toLocalString(d, true);
  };
  const [startDate, setStartDate] = useState(() => defaultStart().slice(0, 10));
  const [startTime, setStartTime] = useState(() => defaultStart().slice(11, 16));
  const [createMode, setCreateMode] = useState<"instant" | "scheduled">("scheduled");
  const scheduledStartAt = `${startDate}T${startTime}`;
  const [access, setAccess] = useState<AccessValue>({ accessMode: "enrolled", guestFields: [], guestPasscode: "" });
  const [shareTarget, setShareTarget] = useState<SessionItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [sRes, cRes] = await Promise.all([
        fetch("/api/v1/sessions", { cache: "no-store" }),
        canCreate ? fetch("/api/v1/classes", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      if (!sRes.ok) throw new Error("دریافت فهرست جلسات ناموفق بود");
      const d = await sRes.json();
      setSessions(d.sessions ?? []);
      setCapacity(d.platformCapacity ?? null);
      if (cRes && cRes.ok) {
        const cd = await cRes.json();
        setClassesList(cd.classes ?? []);
        if (cd.classes?.length) setClassId((prev) => prev || cd.classes[0].id);
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
    } finally {
      setLoading(false);
    }
  }, [canCreate]);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (createMode === "scheduled" && new Date(scheduledStartAt).getTime() < Date.now() - 60_000) {
      setFormError("زمان شروع گذشته است. یک زمان در آینده انتخاب کنید یا «کلاس فوری» را بزنید.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          title,
          description,
          scheduledStartAt: createMode === "instant" ? new Date().toISOString() : new Date(scheduledStartAt).toISOString(),
          startNow: createMode === "instant",
          durationMinutes: Number(durationMinutes),
          maxParticipants: Number(maxParticipants),
          recordingEnabled: recordingFlag && recordingEnabled,
          waitingRoomEnabled,
          accessMode: access.accessMode,
          guestFields: cleanGuestFields(access.guestFields),
          guestPasscode: access.guestPasscode,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFormError(d.error ?? "خطا در زمان‌بندی جلسه");
        return;
      }
      if (createMode === "instant" && d.session?.id) {
        // Start the room right away and take the host straight into it.
        const started = await fetch(`/api/v1/sessions/${d.session.id}/start`, { method: "POST" });
        const sd = await started.json().catch(() => ({}));
        if (!started.ok) {
          setOpenCreate(false);
          await load();
          setToast({ msg: sd.error ?? "جلسه ساخته شد ولی شروع آن ممکن نشد. از لیست جلسات دوباره امتحان کنید.", type: "error" });
          return;
        }
        const joined = await fetch(`/api/v1/sessions/${d.session.id}/join`, { method: "POST" });
        const jd = await joined.json().catch(() => ({}));
        setOpenCreate(false);
        setTitle("");
        setDescription("");
        if (joined.ok && jd.joinUrl) {
          router.push(jd.joinUrl);
          return;
        }
        await Promise.all([load(), refreshMe()]);
        setToast({ msg: "کلاس فوری آغاز شد. از لیست جلسات وارد شوید.", type: "success" });
        return;
      }
      setToast({ msg: access.accessMode === "enrolled" ? "جلسه جدید زمان‌بندی شد و به دانشجویان کلاس اطلاع داده شد." : "جلسه ثبت شد. لینک ورود مهمان آماده است.", type: "success" });
      setOpenCreate(false);
      setTitle("");
      setDescription("");
      setAccess({ accessMode: "enrolled", guestFields: [], guestPasscode: "" });
      await load();
      if (d.session && d.session.accessMode !== "enrolled") setShareTarget({ ...d.session, classTitle: "", courseTitle: "", instructorName: null, totalParticipants: 0, hasPasscode: Boolean(d.session.guestPasscode) });
    } catch {
      setFormError("خطا در برقراری ارتباط با سرور");
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateAs = (mode: "instant" | "scheduled") => {
    setCreateMode(mode);
    setFormError(null);
    if (mode === "scheduled") {
      const d = defaultStart();
      setStartDate(d.slice(0, 10));
      setStartTime(d.slice(11, 16));
    }
    setOpenCreate(true);
  };

  const handleStart = async (id: string) => {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/sessions/${id}/start`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در شروع جلسه زنده", type: "error" });
        return;
      }
      setToast({ msg: "جلسه در سرور BigBlueButton آغاز شد و یک ظرفیت زنده رزرو گردید.", type: "success" });
      await Promise.all([load(), refreshMe()]);
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور", type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleJoin = async (id: string) => {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/sessions/${id}/join`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در ورود هوشمند", type: "error" });
        return;
      }
      router.push(d.joinUrl);
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور", type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleEnd = async (id: string) => {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/sessions/${id}/end`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در پایان جلسه", type: "error" });
        return;
      }
      setToast({
        msg: d.recording
          ? "جلسه پایان یافت، ظرفیت اتاق آزاد شد و ضبط در صف پردازش قرار گرفت."
          : "جلسه پایان یافت و ظرفیت اتاق هم‌زمان آزاد شد.",
        type: "success",
      });
      setConfirmEnd(null);
      await Promise.all([load(), refreshMe()]);
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور", type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const [rescheduling, setRescheduling] = useState<SessionItem | null>(null);
  const [newStartLocal, setNewStartLocal] = useState("");
  const [newDuration, setNewDuration] = useState(90);
  const [cancelTarget, setCancelTarget] = useState<SessionItem | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);

  const openReschedule = (s: SessionItem) => {
    const d = new Date(s.scheduledStartAt);
    const pad = (n: number) => String(n).padStart(2, "0");
    setNewStartLocal(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
    setNewDuration(s.durationMinutes);
    setChangeError(null);
    setRescheduling(s);
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduling) return;
    setChangeError(null);
    setBusyId(rescheduling.id);
    try {
      const res = await fetch(`/api/v1/sessions/${rescheduling.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledStartAt: new Date(newStartLocal).toISOString(),
          durationMinutes: Number(newDuration),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setChangeError(d.error ?? "تغییر زمان ناموفق بود.");
        return;
      }
      setToast({ msg: "زمان جلسه تغییر کرد و دانشجویان مطلع شدند.", type: "success" });
      setRescheduling(null);
      load();
    } catch {
      setChangeError("خطا در برقراری ارتباط با سرور. تغییری ذخیره نشد.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      const res = await fetch(`/api/v1/sessions/${cancelTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "لغو جلسه ناموفق بود.", type: "error" });
        return;
      }
      setToast({ msg: "جلسه لغو شد و دانشجویان مطلع شدند.", type: "success" });
      setCancelTarget(null);
      load();
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور.", type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const tabCounts = {
    all: sessions.length,
    live: sessions.filter((s) => s.status === "live").length,
    scheduled: sessions.filter((s) => s.status === "scheduled").length,
    ended: sessions.filter((s) => s.status === "ended").length,
  };

  const visibleSessions =
    statusTab === "all" ? sessions : sessions.filter((s) => s.status === statusTab);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="کلاس مجازی"
        title="کلاس‌های آنلاین و مدیریت جلسات"
        subtitle={
          recordingFlag
            ? "زمان‌بندی جلسات، کنترل مرکزی ظرفیت هم‌زمان پلتفرم، ورود هوشمند امضاشده و ضبط خودکار."
            : "زمان‌بندی جلسات، کنترل مرکزی ظرفیت هم‌زمان پلتفرم و ورود هوشمند امضاشده."
        }
        actions={
          canCreate && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" icon={Zap} onClick={() => openCreateAs("instant")}>
                کلاس فوری
              </Button>
              <Button variant="primary" icon={Plus} onClick={() => openCreateAs("scheduled")}>
                زمان‌بندی جلسه
              </Button>
            </div>
          )
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {/* Central capacity scheduler rack */}
      {capacity && (
        <section className="surface-card p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <SectionHeader
                title="کنترل‌کننده مرکزی ظرفیت پلتفرم"
                description={`${formatNumber(capacity.maxConcurrentRooms)} اتاق زنده مستقل × ${formatNumber(
                  capacity.maxParticipantsPerRoom
                )} نفر = ${formatNumber(capacity.totalTheoreticalCapacity)} نفر هم‌زمان · نود: ${capacity.bbbNodeHost}`}
                icon={ShieldCheck}
              />
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {Array.from({ length: capacity.maxConcurrentRooms }).map((_, idx) => {
                const occupied = idx < capacity.activeLiveRooms;
                return (
                  <div
                    key={idx}
                    className={`px-3.5 h-10 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                      occupied
                        ? "bg-success-soft border-[rgba(25,168,120,0.28)] text-success-deep"
                        : "bg-surface-2 border-dashed border-line-strong text-ink-2"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${occupied ? "bg-success animate-pulse" : "bg-line-strong"}`}
                      aria-hidden="true"
                    />
                    <span>
                      اتاق {formatNumber(idx + 1)}: {occupied ? "فعال" : "آزاد"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Status tabs */}
      <Tabs
        tabs={STATUS_TABS.map((t) => ({ ...t, count: tabCounts[t.id as keyof typeof tabCounts] }))}
        active={statusTab}
        onChange={setStatusTab}
      />

      {loadError ? (
        <ErrorState onRetry={load} description={loadError} />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : visibleSessions.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={statusTab === "all" ? "جلسه‌ای ثبت نشده است" : "جلسه‌ای در این وضعیت وجود ندارد"}
          description={
            statusTab === "all"
              ? "پس از زمان‌بندی جلسات کلاس، می‌توانید از همین بخش با ورود هوشمند وارد اتاق کلاس آنلاین شوید."
              : "فیلتر وضعیت را تغییر دهید تا جلسات دیگر را مشاهده کنید."
          }
          action={
            canCreate ? (
              <Button variant="primary" icon={Plus} onClick={() => openCreateAs("scheduled")}>
                زمان‌بندی جلسه جدید
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3.5">
          {visibleSessions.map((s) => {
            const isLive = s.status === "live";
            const isBusy = busyId === s.id;
            return (
              <li
                key={s.id}
                className="surface-card p-5 transition-colors"
                style={isLive ? { borderColor: "rgba(25,168,120,0.4)", background: "linear-gradient(115deg,var(--color-success-soft) 0%,var(--color-surface) 55%)" } : undefined}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge status={s.status} size="sm" />
                      {recordingFlag && s.recordingEnabled && (
                        <Badge variant="danger" size="sm">
                          <Video className="w-3 h-3" aria-hidden="true" />
                          ضبط فعال
                        </Badge>
                      )}
                      {s.waitingRoomEnabled && (
                        <Badge variant="warning" size="sm">
                          اتاق انتظار
                        </Badge>
                      )}
                      <Badge variant={s.accessMode === "enrolled" ? "neutral" : "info"} size="sm">
                        {s.accessMode === "enrolled" ? "خصوصی" : s.accessMode === "guest" ? "ورود مهمان" : "کاربران + مهمان"}
                      </Badge>
                    </div>

                    <h3 className="text-base font-extrabold text-ink">{s.title}</h3>
                    <p className="text-xs text-ink-2">
                      {s.classTitle} · {s.courseTitle}
                      {s.instructorName ? ` · استاد: ${s.instructorName}` : ""}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-body-2 pt-0.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                        {formatJalaliDate(s.scheduledStartAt, { withTime: true })} ({formatNumber(s.durationMinutes)} دقیقه)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                        {isLive
                          ? `${formatNumber(s.totalParticipants)} از ${formatNumber(s.maxParticipants)} نفر حاضر`
                          : `سقف ظرفیت ${formatNumber(s.maxParticipants)} نفر`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {s.status === "scheduled" && canModerate && (
                      <Button
                        variant="primary"
                        icon={Radio}
                        loading={isBusy}
                        onClick={() => handleStart(s.id)}
                      >
                        {isBusy ? "در حال بررسی ظرفیت..." : "شروع کلاس زنده"}
                      </Button>
                    )}

                    {s.status === "scheduled" && canModerate && (
                      <>
                        <Button variant="outline" onClick={() => openReschedule(s)}>
                          تغییر زمان
                        </Button>
                        <Button variant="ghost" onClick={() => setCancelTarget(s)}>
                          لغو جلسه
                        </Button>
                      </>
                    )}

                    {isLive && (
                      <>
                        <Button
                          variant="primary"
                          icon={MonitorPlay}
                          loading={isBusy}
                          onClick={() => handleJoin(s.id)}
                        >
                          ورود هوشمند به کلاس
                        </Button>
                        {canModerate && (
                          <Button variant="danger" loading={isBusy} onClick={() => setConfirmEnd(s)}>
                            پایان و آزادسازی ظرفیت
                          </Button>
                        )}
                      </>
                    )}

                    {canModerate && s.status !== "ended" && s.status !== "cancelled" && (
                      <Button variant="outline" icon={Users} onClick={() => setShareTarget(s)}>
                        دسترسی و لینک
                      </Button>
                    )}

                    {recordingFlag && s.status === "ended" && (
                      <Button variant="outline" onClick={() => (window.location.href = "/app/recordings")}>
                        مشاهده ضبط‌ها
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Create session */}
      <Modal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title={createMode === "instant" ? "شروع کلاس آنلاین فوری" : "زمان‌بندی جلسه آنلاین"}
        maxWidth="max-w-2xl"
        subtitle={createMode === "instant" ? "اتاق همین حالا ساخته می‌شود و مستقیم وارد کلاس می‌شوید." : "روز و ساعت جلسه را انتخاب کنید؛ به دانشجویان کلاس اطلاع داده می‌شود."}
      >
        <form onSubmit={handleCreate} className="space-y-5">
          <div role="tablist" aria-label="نوع جلسه" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-fill">
            {([
              { k: "instant", l: "کلاس فوری", d: "همین الان شروع شود", I: Zap },
              { k: "scheduled", l: "زمان‌بندی‌شده", d: "برای روز و ساعت مشخص", I: CalendarClock },
            ] as const).map(({ k, l, d, I }) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={createMode === k}
                onClick={() => setCreateMode(k)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-start transition ${createMode === k ? "bg-surface shadow-[var(--shadow-sm)] text-ink" : "text-ink-2 hover:text-ink"}`}
              >
                <span className={`grid place-items-center w-9 h-9 shrink-0 rounded-lg ${createMode === k ? "bg-primary text-white" : "bg-surface-2 text-ink-3"}`}>
                  <I className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-extrabold truncate">{l}</span>
                  <span className="block text-[11px] text-ink-3 truncate">{d}</span>
                </span>
              </button>
            ))}
          </div>
          {formError && (
            <div className="p-3 rounded-xl bg-danger-soft border border-[rgba(228,85,101,0.22)] text-xs font-medium text-danger-deep">
              {formError}
            </div>
          )}
          <Field label="کلاس اجرایی" required htmlFor="session-class">
            <Select id="session-class" required value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="عنوان جلسه" required htmlFor="session-title">
            <Input
              id="session-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: جلسه ۷ — کارگاه عملی بهینه‌سازی مدل"
            />
          </Field>
          <Field label="توضیحات جلسه" htmlFor="session-desc">
            <Input
              id="session-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مباحث و پیش‌نیازهای جلسه..."
            />
          </Field>
          {createMode === "scheduled" && (
            <div className="rounded-2xl border border-line bg-surface-2 p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="تاریخ جلسه" required htmlFor="session-date">
                  <JalaliDateTimePicker id="session-date" withTime={false} value={startDate} onChange={(v) => setStartDate(v.slice(0, 10))} />
                </Field>
                <Field label="ساعت شروع" required htmlFor="session-time">
                  <TimePicker id="session-time" value={startTime} onChange={setStartTime} />
                </Field>
              </div>
              <p className="flex items-center gap-2 text-xs text-ink-2">
                <CalendarClock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>شروع: <b className="text-ink">{formatJalaliDate(new Date(scheduledStartAt).toISOString(), { withTime: true })}</b></span>
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Field label="مدت (دقیقه)" htmlFor="session-duration">
              <Input
                id="session-duration"
                type="number"
                min={15}
                max={300}
                step={15}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="tabular-nums"
              />
            </Field>
            <Field label="ظرفیت (تا ۵۰)" htmlFor="session-capacity">
              <Input
                id="session-capacity"
                type="number"
                min={2}
                max={50}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
                className="tabular-nums"
              />
            </Field>
          </div>
          <SessionAccessEditor value={access} onChange={setAccess} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
            {recordingFlag && (
              <Checkbox
                checked={recordingEnabled}
                onChange={(e) => setRecordingEnabled(e.target.checked)}
                label="فعال‌سازی ضبط خودکار جلسه"
              />
            )}
            <Checkbox
              checked={waitingRoomEnabled}
              onChange={(e) => setWaitingRoomEnabled(e.target.checked)}
              label="فعال‌سازی اتاق انتظار"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setOpenCreate(false)} disabled={submitting}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" icon={createMode === "instant" ? Zap : undefined} loading={submitting}>
              {createMode === "instant" ? "شروع و ورود به کلاس" : "ثبت جلسه"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(rescheduling)}
        onClose={() => setRescheduling(null)}
        title="تغییر زمان جلسه"
        subtitle={rescheduling ? `«${rescheduling.title}» — تداخل با سایر جلسات کلاس و مدرس بررسی می‌شود.` : ""}
      >
        <form onSubmit={submitReschedule} className="space-y-4">
          {changeError && (
            <div role="alert" className="p-3 rounded-xl bg-danger-soft border border-[rgba(228,85,101,0.22)] text-xs font-medium text-danger-deep">
              {changeError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="زمان جدید شروع" required htmlFor="resch-start">
              <JalaliDateTimePicker id="resch-start" value={newStartLocal} onChange={setNewStartLocal} />
            </Field>
            <Field label="مدت (دقیقه)" htmlFor="resch-dur">
              <Input id="resch-dur" type="number" min={15} max={300} value={newDuration} onChange={(e) => setNewDuration(Number(e.target.value))} className="tabular-nums" />
            </Field>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setRescheduling(null)}>انصراف</Button>
            <Button type="submit" variant="primary" loading={busyId === rescheduling?.id}>ثبت زمان جدید</Button>
          </div>
        </form>
      </Modal>

      <SessionShareModal
        session={shareTarget}
        onClose={() => setShareTarget(null)}
        onSaved={(msg) => {
          setToast({ msg, type: "success" });
          void load();
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        loading={busyId === cancelTarget?.id}
        title="لغو جلسه"
        description={`جلسه «${cancelTarget?.title ?? ""}» لغو می‌شود و به دانشجویان اطلاع داده می‌شود. این عمل قابل بازگشت نیست.`}
        confirmLabel="لغو جلسه"
      />

      <ConfirmDialog
        open={Boolean(confirmEnd)}
        onClose={() => setConfirmEnd(null)}
        onConfirm={() => confirmEnd && handleEnd(confirmEnd.id)}
        loading={busyId === confirmEnd?.id}
        title="پایان جلسه آنلاین"
        description={
          recordingFlag
            ? `جلسه «${confirmEnd?.title ?? ""}» پایان می‌یابد، ظرفیت اتاق زنده آزاد می‌شود و ضبط در صف پردازش قرار می‌گیرد. این عمل قابل بازگشت نیست.`
            : `جلسه «${confirmEnd?.title ?? ""}» پایان می‌یابد و ظرفیت اتاق زنده آزاد می‌شود. این عمل قابل بازگشت نیست.`
        }
        confirmLabel="پایان جلسه و آزادسازی ظرفیت"
      />
    </div>
  );
}
