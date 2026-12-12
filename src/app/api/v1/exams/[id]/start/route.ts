import { NextRequest, NextResponse } from "next/server";
import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, examAttempts, exams } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";
import { attemptState, finalizeAttempt } from "@/lib/exam-attempts";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/exams/[id]/start
 * Opens (or resumes) the caller's attempt. The server records startedAt and
 * computes the deadline; the client timer is only a display aid.
 */
export async function POST(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("assessments:read");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });

  const { tenantId, user } = auth.ctx;
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, id), eq(exams.tenantId, tenantId)))
    .limit(1);
  if (!exam || exam.status !== "published") {
    return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
  }

  const now = new Date();
  if (now < exam.startsAt) {
    return NextResponse.json({ error: "زمان شروع آزمون هنوز نرسیده است." }, { status: 409 });
  }
  if (now > exam.endsAt) {
    return NextResponse.json({ error: "مهلت شرکت در این آزمون به پایان رسیده است." }, { status: 409 });
  }

  const [enr] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(eq(enrollments.classId, exam.classId), eq(enrollments.userId, user.id), eq(enrollments.status, "active"))
    )
    .limit(1);
  if (!enr) return NextResponse.json({ error: "شما در کلاس این آزمون ثبت‌نام نشده‌اید." }, { status: 403 });

  // Resume an open attempt, or finalize an expired one from its saved draft.
  const [open] = await db
    .select()
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.examId, id),
        eq(examAttempts.studentId, user.id),
        eq(examAttempts.tenantId, tenantId),
        eq(examAttempts.status, "in_progress")
      )
    )
    .limit(1);

  if (open) {
    const { deadline, state } = attemptState(open.startedAt, exam, now);
    if (state === "open") {
      return NextResponse.json({
        ok: true,
        resumed: true,
        attemptId: open.id,
        startedAt: open.startedAt,
        deadline,
        durationMinutes: exam.durationMinutes,
        answers: open.answersJson,
      });
    }
    await finalizeAttempt(open.id, open.answersJson, exam, true);
  }

  const [finished] = await db
    .select({ value: count() })
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.examId, id),
        eq(examAttempts.studentId, user.id),
        eq(examAttempts.tenantId, tenantId),
        inArray(examAttempts.status, ["submitted", "graded"])
      )
    );
  if (Number(finished?.value ?? 0) >= exam.maxAttempts) {
    return NextResponse.json(
      { error: `تعداد دفعات مجاز شرکت در این آزمون (${exam.maxAttempts} بار) به پایان رسیده است.` },
      { status: 409 }
    );
  }

  const [attempt] = await db
    .insert(examAttempts)
    .values({
      tenantId,
      examId: id,
      studentId: user.id,
      status: "in_progress",
      answersJson: {},
      startedAt: now,
      submittedAt: now,
    })
    .returning();

  const { deadline } = attemptState(attempt.startedAt, exam, now);
  return NextResponse.json(
    {
      ok: true,
      resumed: false,
      attemptId: attempt.id,
      startedAt: attempt.startedAt,
      deadline,
      durationMinutes: exam.durationMinutes,
      answers: {},
    },
    { status: 201 }
  );
}
