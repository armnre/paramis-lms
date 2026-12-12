import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { examAttempts, exams, type ExamQuestion } from "@/db/schema";
import { examDeadline, gradeAnswers, isPastDeadline } from "./calculations";

export type AttemptDeadlineState = "open" | "expired";

/**
 * Deadline state of an attempt. Drafts and starts use a strict deadline (graceSeconds = 0).
 * Only the final submission tolerates a short latency grace window.
 */
export function attemptState(
  startedAt: Date,
  exam: { durationMinutes: number; endsAt: Date },
  now: Date,
  graceSeconds = 0
): { deadline: Date; state: AttemptDeadlineState } {
  const deadline = examDeadline(startedAt, exam.durationMinutes, exam.endsAt);
  return { deadline, state: isPastDeadline(now, deadline, graceSeconds) ? "expired" : "open" };
}

/**
 * Finalizes an in-progress attempt: grades the given answers and stores the result.
 * Idempotent: a finalized attempt is never re-graded.
 */
export async function finalizeAttempt(
  attemptId: string,
  answers: Record<string, string>,
  exam: typeof exams.$inferSelect,
  expired: boolean
): Promise<{ score: number; status: string; feedback: string }> {
  const { score, hasDescriptive } = gradeAnswers(exam.questionsJson, answers);
  const status = hasDescriptive ? "submitted" : "graded";
  const feedback = expired
    ? "زمان آزمون به پایان رسید؛ آخرین پاسخ‌های ذخیره‌شده به‌صورت خودکار ثبت شد."
    : hasDescriptive
    ? "سؤالات عینی به‌صورت خودکار تصحیح شد؛ سؤالات تشریحی در انتظار بررسی استاد است."
    : `تصحیح خودکار انجام شد. نمره کسب‌شده: ${score} از ${exam.maxScore}`;

  await db
    .update(examAttempts)
    .set({
      answersJson: answers,
      score,
      status,
      feedback,
      submittedAt: new Date(),
    })
    .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.status, "in_progress")));

  return { score, status, feedback };
}
