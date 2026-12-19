"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, UserCheck } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  DataTableSkeleton,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchField,
  Select,
  StatusBadge,
  Tabs,
  ToastBanner,
  type Column,
} from "@/components/ui";
import { formatNumber, formatTimeOnly } from "@/lib/format";

interface AttRow {
  id: string;
  sessionTitle: string;
  sessionDuration: number;
  classTitle: string;
  studentName: string;
  status: string;
  firstJoinAt: string | null;
  lastLeaveAt: string | null;
  totalMinutes: number;
  attendancePercent: number;
  joinCount: number;
  lateMinutes: number;
  absenceReason: string;
  chatCount?: number;
  talkSeconds?: number;
  raiseHandCount?: number;
  pollVotes?: number;
  participationScore?: number;
  source?: string;
}

const PAGE_SIZE = 12;

const STATUS_TABS = [
  { id: "all", label: "همه" },
  { id: "present", label: "حاضر" },
  { id: "late", label: "تأخیر" },
  { id: "absent", label: "غایب" },
  { id: "excused", label: "غیبت موجه" },
];

export default function AttendancePage() {
  const [allRows, setAllRows] = useState<AttRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<AttRow | null>(null);
  const [status, setStatus] = useState("present");
  const [reason, setReason] = useState("");
  const [pct, setPct] = useState(100);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/v1/attendance", { cache: "no-store" });
      if (!res.ok) throw new Error("دریافت گزارش حضور و غیاب ناموفق بود");
      const d = await res.json();
      setAllRows(d.records ?? []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((r) => {
      if (statusTab !== "all" && r.status !== statusTab) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.sessionTitle.toLowerCase().includes(q) ||
        r.classTitle.toLowerCase().includes(q)
      );
    });
  }, [allRows, statusTab, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Pagination resets live in event handlers rather than effects.
  const handleQueryChange = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const handleStatusTabChange = (value: string) => {
    setStatusTab(value);
    setPage(1);
  };

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allRows.length };
    for (const t of STATUS_TABS.slice(1)) {
      counts[t.id] = allRows.filter((r) => r.status === t.id).length;
    }
    return counts;
  }, [allRows]);

  const openEdit = (r: AttRow) => {
    setEditing(r);
    setStatus(r.status);
    setReason(r.absenceReason || "");
    setPct(r.attendancePercent);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/attendance/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, absenceReason: reason, attendancePercent: Number(pct) }),
      });
      if (!res.ok) {
        const d = await res.json();
        setToast({ msg: d.error ?? "خطا در ثبت اصلاحات", type: "error" });
        return;
      }
      setToast({ msg: "وضعیت حضور و غیاب اصلاح و در لاگ امنیتی ثبت شد.", type: "success" });
      setEditing(null);
      load();
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<AttRow>> = useMemo(
    () => [
      {
        key: "student",
        header: "دانشجو",
        render: (r) => <span className="font-bold text-ink">{r.studentName}</span>,
      },
      {
        key: "session",
        header: "جلسه / کلاس",
        render: (r) => (
          <div className="min-w-0">
            <p className="font-semibold text-body line-clamp-1">{r.sessionTitle}</p>
            <p className="text-[11px] text-ink-3">{r.classTitle}</p>
          </div>
        ),
      },
      {
        key: "status",
        header: "وضعیت",
        render: (r) => (
          <div>
            <StatusBadge status={r.status} size="sm" />
            {r.lateMinutes > 0 && (
              <p className="text-[10px] text-warning-deep mt-1">
                {formatNumber(r.lateMinutes)} دقیقه تأخیر
              </p>
            )}
          </div>
        ),
      },
      {
        key: "time",
        header: "ورود / خروج",
        hideOnMobile: true,
        render: (r) => (
          <div className="text-body-2">
            <span className="ltr-num">
              {formatTimeOnly(r.firstJoinAt)} تا {formatTimeOnly(r.lastLeaveAt)}
            </span>
            <p className="text-[10px] text-ink-3">{formatNumber(r.joinCount)} بار اتصال</p>
          </div>
        ),
      },
      {
        key: "duration",
        header: "مدت و درصد حضور",
        render: (r) => (
          <div>
            <p className="font-bold text-ink tabular-nums">
              {formatNumber(r.totalMinutes)} / {formatNumber(r.sessionDuration)} دقیقه
            </p>
            <p className="text-[11px] text-ink-2 tabular-nums">
              ({formatNumber(r.attendancePercent)}٪)
            </p>
          </div>
        ),
      },
      {
        key: "participation",
        header: "مشارکت",
        render: (r) =>
          r.source === "bbb" ? (
            <div className="min-w-[120px]">
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-track overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${r.participationScore ?? 0}%` }} />
                </div>
                <span className="text-xs font-bold text-ink tabular-nums">{formatNumber(r.participationScore ?? 0)}</span>
              </div>
              <p className="text-[10px] text-ink-3 mt-1">
                {formatNumber(r.chatCount ?? 0)} چت · {formatNumber(Math.round((r.talkSeconds ?? 0) / 60))} دقیقه صحبت · {formatNumber(r.raiseHandCount ?? 0)} دست‌بالا
              </p>
            </div>
          ) : (
            <span className="text-[11px] text-ink-3">پس از پایان کلاس</span>
          ),
      },
      {
        key: "actions",
        header: "عملیات",
        align: "end",
        render: (r) => (
          <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
            اصلاح
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div>
      <PageHeader
        eyebrow="ارزیابی و گزارش"
        title="حضور و غیاب هوشمند جلسات"
        subtitle="ثبت خودکار زمان ورود و خروج، اتصال مجدد، تأخیر و درصد حضور؛ با امکان اصلاح توسط استاد و خروجی اکسل."
        actions={
          <Button variant="outline" icon={Download} onClick={() => (window.location.href = "/api/v1/attendance?format=csv")}>
            خروجی اکسل (CSV)
          </Button>
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {/* Status tabs + search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <Tabs
          tabs={STATUS_TABS.map((t) => ({ ...t, count: tabCounts[t.id] ?? 0 }))}
          active={statusTab}
          onChange={handleStatusTabChange}
        />
        <SearchField
          value={query}
          onChange={handleQueryChange}
          placeholder="جست‌وجوی دانشجو، جلسه یا کلاس..."
          label="جست‌وجوی حضور و غیاب"
          className="lg:w-80"
        />
      </div>

      {loadError ? (
        <div className="surface-card p-10 text-center">
          <p className="text-sm font-bold text-danger-deep">{loadError}</p>
          <Button variant="primary" className="mt-4" onClick={load}>
            تلاش مجدد
          </Button>
        </div>
      ) : loading ? (
        <DataTableSkeleton rows={8} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={pageRows}
            rowKey={(r) => r.id}
            emptyTitle="گزارش حضوری یافت نشد"
            emptyDescription={
              query.trim() || statusTab !== "all"
                ? "هیچ رکوردی با فیلترهای انتخاب‌شده مطابقت ندارد. فیلترها را تغییر دهید."
                : "با ورود دانشجویان به کلاس‌های آنلاین، سوابق ورود و خروج به‌صورت خودکار در اینجا ثبت می‌شود."
            }
          />
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={filtered.length}
            perPage={PAGE_SIZE}
          />
        </>
      )}

      {/* Edit dialog */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`اصلاح حضور و غیاب — ${editing?.studentName ?? ""}`}
        subtitle={editing?.sessionTitle}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="وضعیت حضور" required htmlFor="att-status">
              <Select id="att-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="present">حاضر</option>
                <option value="late">تأخیر</option>
                <option value="absent">غایب</option>
                <option value="excused">غیبت موجه</option>
              </Select>
            </Field>
            <Field label="درصد حضور" htmlFor="att-pct" hint="عددی بین ۰ تا ۱۰۰">
              <Input
                id="att-pct"
                type="number"
                min={0}
                max={100}
                value={pct}
                onChange={(e) => setPct(Number(e.target.value))}
                className="tabular-nums"
              />
            </Field>
          </div>
          <Field label="علت غیبت یا یادداشت استاد" htmlFor="att-reason">
            <textarea
              id="att-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="مثال: گواهی پزشکی ارائه شده یا قطعی اینترنت تأییدشده..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-sm leading-7 resize-y focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(30, 111, 241,0.16)]"
            />
          </Field>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              ذخیره تغییرات
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
