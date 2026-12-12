import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  attendancePercent,
  examDeadline,
  findScheduleConflict,
  isPastDeadline,
  rangesOverlap,
  validatePasswordPolicy,
  gradeAnswers,
} from "../../src/lib/calculations";

const t = (iso: string) => new Date(iso);

describe("schedule overlap", () => {
  test("overlapping ranges are detected", () => {
    assert.equal(
      rangesOverlap({ start: t("2030-01-01T10:00:00Z"), durationMinutes: 60 }, { start: t("2030-01-01T10:30:00Z"), durationMinutes: 60 }),
      true
    );
  });
  test("back-to-back ranges do not overlap (end is exclusive)", () => {
    assert.equal(
      rangesOverlap({ start: t("2030-01-01T10:00:00Z"), durationMinutes: 60 }, { start: t("2030-01-01T11:00:00Z"), durationMinutes: 60 }),
      false
    );
  });
  test("findScheduleConflict ignores the session being edited", () => {
    const existing = [{ id: "a", start: t("2030-01-01T10:00:00Z"), durationMinutes: 60 }];
    const candidate = { start: t("2030-01-01T10:15:00Z"), durationMinutes: 30 };
    assert.equal(findScheduleConflict(candidate, existing)?.id, "a");
    assert.equal(findScheduleConflict(candidate, existing, "a"), null);
  });
});

describe("exam deadlines", () => {
  test("deadline is the earlier of attempt start + duration and exam window end", () => {
    const start = t("2030-01-01T10:00:00Z");
    const windowEnd = t("2030-01-01T10:10:00Z");
    assert.equal(examDeadline(start, 30, windowEnd).toISOString(), "2030-01-01T10:10:00.000Z");
    assert.equal(examDeadline(start, 5, windowEnd).toISOString(), "2030-01-01T10:05:00.000Z");
  });
  test("submission grace window tolerates latency but rejects late submissions", () => {
    const deadline = t("2030-01-01T10:00:00Z");
    assert.equal(isPastDeadline(t("2030-01-01T10:00:20Z"), deadline), false, "within 30s grace");
    assert.equal(isPastDeadline(t("2030-01-01T10:01:00Z"), deadline), true, "after grace");
  });
});

describe("password policy", () => {
  test("rejects short, letters-only and digits-only passwords", () => {
    assert.ok(validatePasswordPolicy("abc12"));
    assert.ok(validatePasswordPolicy("onlyletters"));
    assert.ok(validatePasswordPolicy("12345678"));
  });
  test("accepts a letter+digit password of length >= 8", () => {
    assert.equal(validatePasswordPolicy("Secret123"), null);
  });
  test("rejects absurdly long passwords (DoS guard)", () => {
    assert.ok(validatePasswordPolicy("a1".repeat(80)));
  });
});

describe("attendance calculation", () => {
  test("percentage is clamped to 0..100 and handles zero duration", () => {
    assert.equal(attendancePercent(45, 90), 50);
    assert.equal(attendancePercent(200, 90), 100);
    assert.equal(attendancePercent(10, 0), 0);
  });
});

describe("exam evaluation", () => {
  const questions = [
    { id: "q1", type: "mcq" as const, prompt: "p", options: ["a", "b"], correctAnswer: "b", points: 10 },
    { id: "q2", type: "true_false" as const, prompt: "p", options: ["صحیح", "غلط"], correctAnswer: "صحیح", points: 5 },
    { id: "q3", type: "fill_blank" as const, prompt: "p", correctAnswer: "Dropout", points: 5 },
    { id: "q4", type: "descriptive" as const, prompt: "p", points: 10 },
  ];

  test("objective answers are graded case-insensitively; wrong answers score zero", () => {
    const r = gradeAnswers(questions, { q1: "b", q2: "غلط", q3: "dropout" });
    assert.equal(r.score, 15);
    assert.equal(r.hasDescriptive, true);
  });

  test("descriptive answers receive only pending partial credit", () => {
    assert.equal(gradeAnswers(questions, { q4: "کوتاه" }).score, 0);
    assert.equal(gradeAnswers(questions, { q4: "این یک پاسخ تشریحی کامل و معنادار است" }).score, 5);
  });
});
