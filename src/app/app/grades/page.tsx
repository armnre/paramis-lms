"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Printer } from "lucide-react";
import { EmptyState, LoadingGrid, PageHeader } from "@/components/ui";
import { formatNumber, toFaDigits } from "@/lib/format";

interface GradeRow {
  enrollmentId: string;
  studentName: string;
  studentEmail: string;
  classTitle: string;
  classCode: string;
  courseTitle: string;
  termName: string;
  assignmentAvg20: number | null;
  examAvg20: number | null;
  attendanceAvgPercent: number;
  finalScore: number | null;
  certificateEligible: boolean;
  items: Array<{ kind: string; title: string; score: number | null; maxScore: number; feedback: string }>;
}

export default function GradesPage() {
  const [rows, setRows] = useState<GradeRow[]>([]);
  const [minAtt, setMinAtt] = useState(75);
  const [tenantName, setTenantName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/grades", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setRows(d.gradebook ?? []);
          setMinAtt(d.minAttendancePercent ?? 75);
          setTenantName(d.tenantName ?? "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader
        title="نمرات، کارنامه و گواهینامه"
        subtitle={`محاسبه وزنی نمره نهایی (تکالیف ۳۵٪ · آزمون‌ها ۴۵٪ · حضور ۲۰٪) — حداقل حضور مجاز: ${formatNumber(minAtt)}٪`}
        actions={
          <button
            onClick={() => window.print()}
            className="no-print bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ / خروجی PDF کارنامه</span>
          </button>
        }
      />

      {loading ? (
        <LoadingGrid count={3} />
      ) : rows.length === 0 ? (
        <EmptyState title="کارنامه‌ای برای نمایش وجود ندارد" description="پس از ثبت‌نام در کلاس و نمره‌دهی تکالیف و آزمون‌ها، کارنامه شما در این بخش محاسبه می‌شود." icon={Award} />
      ) : (
        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.enrollmentId} className="surface-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    {tenantName} · {r.termName} · {r.classCode}
                  </p>
                  <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                    {r.studentName} — {r.classTitle}
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  {r.certificateEligible && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      واجد شرایط گواهینامه
                    </span>
                  )}
                  <div className="px-4 py-2 rounded-xl tenant-soft text-center">
                    <p className="text-[10px] font-bold">نمره نهایی</p>
                    <p className="text-lg font-extrabold">
                      {r.finalScore !== null ? `${toFaDigits(r.finalScore)} / ۲۰` : "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-3 rounded-xl bg-slate-50">
                  <p className="text-[11px] text-slate-500">میانگین تکالیف (۳۵٪)</p>
                  <p className="text-base font-extrabold text-slate-900 mt-0.5">
                    {r.assignmentAvg20 !== null ? toFaDigits(r.assignmentAvg20) : "—"}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <p className="text-[11px] text-slate-500">میانگین آزمون‌ها (۴۵٪)</p>
                  <p className="text-base font-extrabold text-slate-900 mt-0.5">
                    {r.examAvg20 !== null ? toFaDigits(r.examAvg20) : "—"}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <p className="text-[11px] text-slate-500">نرخ حضور (۲۰٪)</p>
                  <p className="text-base font-extrabold text-slate-900 mt-0.5">
                    {formatNumber(r.attendanceAvgPercent)}٪
                  </p>
                </div>
              </div>

              {r.items.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {r.items.map((it, i) => (
                    <div key={i} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg border border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[10px]">
                          {it.kind}
                        </span>
                        <span className="font-medium text-slate-800">{it.title}</span>
                      </div>
                      <span className="font-bold text-slate-900">
                        {toFaDigits(it.score)} / {formatNumber(it.maxScore)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
