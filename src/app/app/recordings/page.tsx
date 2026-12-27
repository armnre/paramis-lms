"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, HardDrive, Play, RefreshCw, Video } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import { ListFilters, optionsFrom } from "@/components/ListFilters";
import { EmptyState, LoadingGrid, Modal, PageHeader, ToastBanner } from "@/components/ui";
import { formatJalaliDate, formatNumber, formatStorage, RECORDING_STATUS_META } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface RecordingItem {
  id: string;
  bbbRecordId: string;
  title: string;
  classTitle: string;
  courseTitle: string;
  status: string;
  durationMinutes: number;
  sizeMb: number;
  playbackFormat: string;
  retryCount: number;
  summaryText: string;
  playbackUrl?: string | null;
  createdAt: string;
}

export default function RecordingsPage() {
  const { me } = useWorkspace();
  const canManage = hasPermission(me?.activeMembership?.role ?? "student", "recordings:manage");
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [recordingFeatureOn, setRecordingFeatureOn] = useState(true);
  const [rq, setRq] = useState("");
  const [rst, setRst] = useState("all");
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState<RecordingItem | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [playProgress, setPlayProgress] = useState(24);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/recordings", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setRecordings(d.recordings ?? []);
        if (d.recordingEnabled === false) setRecordingFeatureOn(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleSync = async (id: string) => {
    setSyncingId(id);
    try {
      const res = await fetch(`/api/v1/recordings/${id}/sync`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        setToast({ msg: d.error ?? "خطا در همگام‌سازی ضبط", type: "error" });
        return;
      }
      setToast({ msg: "ضبط با موفقیت پردازش، همگام‌سازی و آماده پخش شد.", type: "success" });
      load();
    } finally {
      setSyncingId(null);
    }
  };

  const rql = rq.trim().toLowerCase();
  const visibleRecs = recordings.filter(
    (r) => (rst === "all" || r.status === rst) && (!rql || `${r.title} ${r.classTitle} ${r.courseTitle} ${r.summaryText}`.toLowerCase().includes(rql))
  );

  return (
    <div>
      <PageHeader
        title="آرشیو جلسات ضبط‌شده"
        subtitle="هر ضبط به سازمان، دوره، کلاس و جلسه متصل است و فقط برای دانشجویان مجاز قابل مشاهده است."
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {loading ? (
        <LoadingGrid count={3} />
      ) : !recordingFeatureOn ? (
        <EmptyState
          title="ضبط کلاس در حال حاضر غیرفعال است"
          description="قابلیت ضبط جلسات آنلاین موقتاً از دسترس خارج شده است. کلاس‌های شما بدون ضبط برگزار می‌شوند و حضور و غیاب همچنان ثبت می‌شود."
          icon={Video}
          action={
            <Link
              href="/app/sessions"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-hover transition-colors"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              بازگشت به کلاس‌های آنلاین
            </Link>
          }
        />
      ) : recordings.length === 0 ? (
        <EmptyState
          title="هنوز جلسه ضبط‌شده‌ای ثبت نشده است"
          description="پس از پایان جلسات آنلاین دارای ضبط فعال، فایل بازپخش در این صفحه قرار می‌گیرد."
          icon={Video}
        />
      ) : (
        <>
        <ListFilters query={rq} onQuery={setRq} placeholder="جست‌وجو در ضبط‌ها، کلاس یا خلاصه…" value={rst} onValue={setRst}
          options={optionsFrom(recordings, (r) => r.status, (k) => REC_STATUS[k] ?? k)} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleRecs.length === 0 && <p className="md:col-span-2 py-12 text-center text-sm text-ink-3">ضبطی با این فیلتر پیدا نشد.</p>}
          {visibleRecs.map((r) => {
            const meta = RECORDING_STATUS_META[r.status] ?? RECORDING_STATUS_META.pending;
            return (
              <div key={r.id} className="surface-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.className}`}>
                      {meta.label}
                    </span>
                    <span className="text-[11px] text-ink-3">{formatJalaliDate(r.createdAt)}</span>
                  </div>
                  <h3 className="text-base font-bold text-ink mt-2.5">{r.title}</h3>
                  <p className="text-xs text-ink-3 mt-0.5">{r.classTitle}</p>
                  <p className="text-xs text-ink-2 mt-2.5 leading-relaxed">{r.summaryText}</p>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatNumber(r.durationMinutes)} دقیقه
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="w-3.5 h-3.5" />
                      {formatStorage(r.sizeMb)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status !== "ready" && canManage && (
                      <button
                        disabled={syncingId === r.id}
                        onClick={() => handleSync(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-primary-soft text-primary hover:bg-primary/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingId === r.id ? "animate-spin" : ""}`} />
                        <span>همگام‌سازی و انتشار</span>
                      </button>
                    )}
                    {r.status === "ready" && (
                      <button
                        onClick={() => {
                          setPlayProgress(20);
                          setPlaying(r);
                        }}
                        className="tenant-bg text-white px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>پخش بازپخش</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </>
      )}

      {/* Interactive BBB Presentation Playback Modal */}
      <Modal
        open={Boolean(playing)}
        onClose={() => setPlaying(null)}
        title={playing?.title ?? ""}
        subtitle={playing ? `فرمت بازپخش BigBlueButton (اسلاید + صوت + تخته) · شناسه: ${playing.bbbRecordId}` : ""}
        maxWidth="max-w-3xl"
      >
        {playing && (
          <div className="space-y-4">
            {playing.playbackUrl && (
              <div className="rounded-2xl overflow-hidden bg-black aspect-video">
                <iframe
                  src={playing.playbackUrl}
                  title={playing.title}
                  allow="autoplay; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            )}
            <div className={`${playing.playbackUrl ? "hidden" : ""} rounded-2xl bg-ink text-white p-8 flex flex-col justify-between min-h-[260px] relative overflow-hidden`}>
              <div className="flex items-center justify-between text-xs text-ink-3">
                <span className="px-2.5 py-1 rounded-full bg-white/10">بازپخش تعاملی BBB Presentation</span>
                <span>{playing.courseTitle}</span>
              </div>
              <div className="my-6 space-y-2">
                <h4 className="text-xl font-extrabold">{playing.title}</h4>
                <p className="text-sm text-ink-3 max-w-xl leading-relaxed">{playing.summaryText}</p>
              </div>
              <div className="space-y-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={playProgress}
                  onChange={(e) => setPlayProgress(Number(e.target.value))}
                  className="w-full accent-blue-500 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-ink-3">
                  <span>
                    دقیقه {formatNumber(Math.round((playProgress / 100) * playing.durationMinutes))} از{" "}
                    {formatNumber(playing.durationMinutes)}
                  </span>
                  <span>دسترسی امن محدود به اعضای کلاس</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

const REC_STATUS: Record<string, string> = { ready: "آماده پخش", processing: "در حال پردازش", failed: "ناموفق", pending: "در صف" };
