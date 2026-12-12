/**
 * Pure business-rule functions. No database or I/O here so they can be
 * unit-tested deterministically (see tests/unit).
 */

export interface TimeRange {
  start: Date;
  durationMinutes: number;
}

/** True when [a] and [b] overlap. End is exclusive. */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  const aStart = a.start.getTime();
  const aEnd = aStart + a.durationMinutes * 60_000;
  const bStart = b.start.getTime();
  const bEnd = bStart + b.durationMinutes * 60_000;
  return aStart < bEnd && bStart < aEnd;
}

/** Returns the first conflicting session (if any) among existing sessions. */
export function findScheduleConflict<T extends TimeRange & { id: string }>(
  candidate: TimeRange,
  existing: T[],
  excludeId?: string
): T | null {
  return existing.find((s) => s.id !== excludeId && rangesOverlap(candidate, s)) ?? null;
}

/** Exam deadline = min(attempt start + duration, exam end). */
export function examDeadline(startedAt: Date, durationMinutes: number, examEndsAt: Date): Date {
  const byDuration = new Date(startedAt.getTime() + durationMinutes * 60_000);
  return byDuration.getTime() < examEndsAt.getTime() ? byDuration : examEndsAt;
}

/** Grace window (seconds) that tolerates network latency at submit time. */
export const EXAM_SUBMIT_GRACE_SECONDS = 30;

export function isPastDeadline(now: Date, deadline: Date, graceSeconds = EXAM_SUBMIT_GRACE_SECONDS): boolean {
  return now.getTime() > deadline.getTime() + graceSeconds * 1000;
}

/** Password policy: at least 8 characters, letters and digits. */
export function validatePasswordPolicy(password: string): string | null {
  if (password.length < 8) return "رمز عبور باید حداقل ۸ کاراکتر باشد.";
  if (password.length > 128) return "رمز عبور بیش از حد طولانی است.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "رمز عبور باید ترکیبی از حروف انگلیسی و عدد باشد.";
  }
  return null;
}

/** Attendance percentage of a session, clamped to [0, 100]. */
export function attendancePercent(totalMinutes: number, sessionDurationMinutes: number): number {
  if (sessionDurationMinutes <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((totalMinutes / sessionDurationMinutes) * 100)));
}

/** Minimal question shape used for grading (kept local so this module has no DB imports). */
export interface GradableQuestion {
  id: string;
  type: "mcq" | "true_false" | "fill_blank" | "descriptive";
  correctAnswer?: string;
  points: number;
}

/** Auto-grades objective questions. Descriptive answers receive pending partial credit. */
export function gradeAnswers(
  questions: GradableQuestion[],
  answers: Record<string, string>
): { score: number; hasDescriptive: boolean } {
  let earned = 0;
  let hasDescriptive = false;
  for (const q of questions) {
    const userAns = (answers[q.id] ?? "").trim();
    if (q.type === "descriptive") {
      hasDescriptive = true;
      if (userAns.length >= 15) earned += q.points * 0.5; // pending instructor review
      continue;
    }
    const correct = (q.correctAnswer ?? "").trim().toLowerCase();
    if (correct && userAns.toLowerCase() === correct) earned += q.points;
  }
  return { score: Math.round(earned * 10) / 10, hasDescriptive };
}

