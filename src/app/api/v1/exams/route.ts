import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { classes, courses, enrollments, examAttempts, exams, users } from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("assessments:read");
  if (!auth.ok) return auth.response;

  const { tenantId, user, activeMembership } = auth.ctx;
  const isStaff = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);

  let enrolledClassIds: string[] = [];
  if (!isStaff) {
    const enr = await db
      .select({ classId: enrollments.classId })
      .from(enrollments)
      .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.userId, user.id)));
    enrolledClassIds = enr.map((e) => e.classId);
    if (enrolledClassIds.length === 0) return NextResponse.json({ exams: [] });
  }

  const rows = await db
    .select({
      id: exams.id,
      classId: exams.classId,
      classTitle: classes.title,
      courseTitle: courses.title,
      title: exams.title,
      description: exams.description,
      durationMinutes: exams.durationMinutes,
      maxAttempts: exams.maxAttempts,
      maxScore: exams.maxScore,
      weightPercent: exams.weightPercent,
      shuffleQuestions: exams.shuffleQuestions,
      questionsJson: exams.questionsJson,
      startsAt: exams.startsAt,
      endsAt: exams.endsAt,
      status: exams.status,
      createdAt: exams.createdAt,
    })
    .from(exams)
    .innerJoin(classes, eq(exams.classId, classes.id))
    .innerJoin(courses, eq(exams.courseId, courses.id))
    .where(
      isStaff
        ? eq(exams.tenantId, tenantId)
        : and(
            eq(exams.tenantId, tenantId),
            eq(exams.status, "published"),
            inArray(exams.classId, enrolledClassIds)
          )
    )
    .orderBy(desc(exams.createdAt));

  const attempts = await db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      studentId: examAttempts.studentId,
      studentName: users.fullName,
      score: examAttempts.score,
      status: examAttempts.status,
      feedback: examAttempts.feedback,
      submittedAt: examAttempts.submittedAt,
    })
    .from(examAttempts)
    .innerJoin(users, eq(examAttempts.studentId, users.id))
    .where(
      isStaff
        ? eq(examAttempts.tenantId, tenantId)
        : and(eq(examAttempts.tenantId, tenantId), eq(examAttempts.studentId, user.id))
    )
    .orderBy(desc(examAttempts.submittedAt));

  const attMap = new Map<string, typeof attempts>();
  for (const a of attempts) {
    const arr = attMap.get(a.examId) ?? [];
    arr.push(a);
    attMap.set(a.examId, arr);
  }

  return NextResponse.json({
    exams: rows.map((ex) => {
      const list = attMap.get(ex.id) ?? [];
      // Hide correct answers from students before submitting
      const safeQuestions = isStaff
        ? ex.questionsJson
        : ex.questionsJson.map((q) => ({
            id: q.id,
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            points: q.points,
          }));
      return {
        ...ex,
        questionsJson: safeQuestions,
        questionsCount: ex.questionsJson.length,
        attemptsCount: list.length,
        myAttempts: isStaff ? [] : list,
        attempts: isStaff ? list : [],
      };
    }),
  });
}

const createExamSchema = z.object({
  classId: z.string().uuid(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(800).optional().default(""),
  durationMinutes: z.number().int().min(5).max(240).default(30),
  maxAttempts: z.number().int().min(1).max(10).default(2),
  weightPercent: z.number().int().min(1).max(100).default(40),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  questions: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(["mcq", "true_false", "fill_blank", "descriptive"]),
        prompt: z.string().min(3),
        options: z.array(z.string()).optional(),
        correctAnswer: z.string().optional(),
        points: z.number().min(0.5).max(100),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("assessments:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createExamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات آزمون یا سؤالات نامعتبر است.") }, { status: 400 });
  }

  const d = parsed.data;
  const [cls] = await db
    .select()
    .from(classes)
    .where(and(eq(classes.id, d.classId), eq(classes.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!cls) return NextResponse.json({ error: "کلاس یافت نشد." }, { status: 404 });

  const totalScore = d.questions.reduce((acc, q) => acc + q.points, 0);

  const [created] = await db
    .insert(exams)
    .values({
      tenantId: auth.ctx.tenantId,
      classId: cls.id,
      courseId: cls.courseId,
      createdBy: auth.ctx.user.id,
      title: d.title,
      description: d.description,
      durationMinutes: d.durationMinutes,
      maxAttempts: d.maxAttempts,
      maxScore: totalScore,
      weightPercent: d.weightPercent,
      questionsJson: d.questions,
      startsAt: d.startsAt ? new Date(d.startsAt) : new Date(),
      endsAt: d.endsAt ? new Date(d.endsAt) : new Date(Date.now() + 14 * 86400_000),
      status: "published",
    })
    .returning();

  return NextResponse.json({ ok: true, exam: created }, { status: 201 });
}
