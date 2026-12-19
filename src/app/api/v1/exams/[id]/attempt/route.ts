import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, examAttempts, exams, notifications } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";
import { attemptState, finalizeAttempt } from "@/lib/exam-attempts";
import { EXAM_SUBMIT_GRACE_SECONDS } from "@/lib/calculations";

export const dynamic = "force-dynamic";

const answersSchema = z.object({
  answers: z.record(z.string().max(64), z.string().max(2000)).default({}),
});

/** Saves draft answers for the open attempt. Expired attempts are finalized automatically. */
export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("assessments:read");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });

  const parsed = answersSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: friendlyZodError(parsed.error, "پاسخ‌های ارسالی نامعتبر است.") }, { status: 400 });

  const { tenantId, user } = auth.ctx;
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, id), eq(exams.tenantId, tenantId)))
    .limit(1);
  if (!exam) return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });

  const [attempt] = await db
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
  if (!attempt) {
    return NextResponse.json({ error: "آزمونی در حال انجام نیست. ابتدا آزمون را شروع کنید." }, { status: 409 });
  }

  const now = new Date();
  const { state, deadline } = attemptState(attempt.startedAt, exam, now);
  if (state === "expired") {
    const result = await finalizeAttempt(attempt.id, attempt.answersJson, exam, true);
    return NextResponse.json(
      { error: "زمان آزمون به پایان رسید و پاسخ‌ها ثبت شدند.", expired: true, score: result.score },
      { status: 410 }
    );
  }

  await db
    .update(examAttempts)
    .set({ answersJson: parsed.data.answers })
    .where(eq(examAttempts.id, attempt.id));

  return NextResponse.json({ ok: true, savedAt: now, deadline });
}

/** Submits the attempt. Server-side deadline is authoritative. */
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("assessments:read");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });

  const parsed = answersSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: friendlyZodError(parsed.error, "پاسخ‌نامه ارسال‌شده نامعتبر است.") }, { status: 400 });

  const { tenantId, user } = auth.ctx;
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, id), eq(exams.tenantId, tenantId)))
    .limit(1);
  if (!exam) return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });

  const [enr] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(eq(enrollments.classId, exam.classId), eq(enrollments.userId, user.id), eq(enrollments.status, "active"))
    )
    .limit(1);
  if (!enr) return NextResponse.json({ error: "شما در کلاس این آزمون ثبت‌نام نشده‌اید." }, { status: 403 });

  const [attempt] = await db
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
  if (!attempt) {
    return NextResponse.json({ error: "آزمونی در حال انجام نیست. ابتدا آزمون را شروع کنید." }, { status: 409 });
  }

  const now = new Date();
  const { state } = attemptState(attempt.startedAt, exam, now, EXAM_SUBMIT_GRACE_SECONDS);
  // After the deadline the saved draft is authoritative; late submitted answers are ignored.
  const answers = state === "open" ? parsed.data.answers : attempt.answersJson;
  const result = await finalizeAttempt(attempt.id, answers, exam, state === "expired");

  await db.insert(notifications).values({
    tenantId,
    userId: user.id,
    title: `نتیجه آزمون «${exam.title}»`,
    body:
      result.status === "graded"
        ? `نمره ثبت‌شده شما: ${result.score} از ${exam.maxScore}`
        : "پاسخ‌های عینی تصحیح شد؛ بخش تشریحی در انتظار بررسی استاد است.",
    category: "grade",
    linkUrl: "/app/exams",
  });

  return NextResponse.json({
    ok: true,
    autoSubmitted: state === "expired",
    attempt: { id: attempt.id, score: result.score, status: result.status },
    maxScore: exam.maxScore,
  });
}
