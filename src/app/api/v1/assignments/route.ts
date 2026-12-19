import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { assignments, classes, courses, enrollments, notifications, submissions, users } from "@/db/schema";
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
    if (enrolledClassIds.length === 0) {
      return NextResponse.json({ assignments: [] });
    }
  }

  const rows = await db
    .select({
      id: assignments.id,
      classId: assignments.classId,
      classTitle: classes.title,
      courseId: assignments.courseId,
      courseTitle: courses.title,
      title: assignments.title,
      description: assignments.description,
      dueAt: assignments.dueAt,
      maxScore: assignments.maxScore,
      weightPercent: assignments.weightPercent,
      allowResubmission: assignments.allowResubmission,
      status: assignments.status,
      createdAt: assignments.createdAt,
    })
    .from(assignments)
    .innerJoin(classes, eq(assignments.classId, classes.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      isStaff
        ? eq(assignments.tenantId, tenantId)
        : and(
            eq(assignments.tenantId, tenantId),
            eq(assignments.status, "published"),
            inArray(assignments.classId, enrolledClassIds)
          )
    )
    .orderBy(desc(assignments.dueAt));

  const subRows = await db
    .select({
      id: submissions.id,
      assignmentId: submissions.assignmentId,
      studentId: submissions.studentId,
      studentName: users.fullName,
      answerText: submissions.answerText,
      attachmentName: submissions.attachmentName,
      score: submissions.score,
      feedback: submissions.feedback,
      status: submissions.status,
      submittedAt: submissions.submittedAt,
      gradedAt: submissions.gradedAt,
    })
    .from(submissions)
    .innerJoin(users, eq(submissions.studentId, users.id))
    .where(
      isStaff
        ? eq(submissions.tenantId, tenantId)
        : and(eq(submissions.tenantId, tenantId), eq(submissions.studentId, user.id))
    )
    .orderBy(desc(submissions.submittedAt));

  const subMap = new Map<string, typeof subRows>();
  for (const s of subRows) {
    const arr = subMap.get(s.assignmentId) ?? [];
    arr.push(s);
    subMap.set(s.assignmentId, arr);
  }

  return NextResponse.json({
    assignments: rows.map((a) => {
      const subs = subMap.get(a.id) ?? [];
      return {
        ...a,
        submissionsCount: subs.length,
        pendingGradeCount: subs.filter((s) => s.status !== "graded").length,
        mySubmission: isStaff ? null : subs[0] ?? null,
        submissions: isStaff ? subs : [],
      };
    }),
  });
}

const createSchema = z.object({
  classId: z.string().uuid(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(1500).optional().default(""),
  dueAt: z.string().min(8),
  maxScore: z.number().min(1).max(100).default(20),
  weightPercent: z.number().int().min(1).max(100).default(25),
  allowResubmission: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("assessments:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات تکلیف نامعتبر است.") }, { status: 400 });
  }

  const d = parsed.data;
  const dueDate = new Date(d.dueAt);
  if (Number.isNaN(dueDate.getTime())) {
    return NextResponse.json({ error: "تاریخ مهلت ارسال نامعتبر است." }, { status: 400 });
  }

  const [cls] = await db
    .select()
    .from(classes)
    .where(and(eq(classes.id, d.classId), eq(classes.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!cls) {
    return NextResponse.json({ error: "کلاس انتخاب‌شده یافت نشد." }, { status: 404 });
  }

  const [created] = await db
    .insert(assignments)
    .values({
      tenantId: auth.ctx.tenantId,
      classId: cls.id,
      courseId: cls.courseId,
      createdBy: auth.ctx.user.id,
      title: d.title,
      description: d.description,
      dueAt: dueDate,
      maxScore: d.maxScore,
      weightPercent: d.weightPercent,
      allowResubmission: d.allowResubmission,
      status: "published",
    })
    .returning();

  const enrolled = await db
    .select({ userId: enrollments.userId })
    .from(enrollments)
    .where(and(eq(enrollments.classId, cls.id), eq(enrollments.role, "student")));

  if (enrolled.length > 0) {
    await db.insert(notifications).values(
      enrolled.map((e) => ({
        tenantId: auth.ctx.tenantId,
        userId: e.userId,
        title: `تکلیف جدید: ${d.title}`,
        body: `تکلیف جدیدی در کلاس «${cls.title}» با حداکثر نمره ${d.maxScore} تعریف شد.`,
        category: "assignment",
        linkUrl: "/app/assignments",
      }))
    );
  }

  return NextResponse.json({ ok: true, assignment: created }, { status: 201 });
}
