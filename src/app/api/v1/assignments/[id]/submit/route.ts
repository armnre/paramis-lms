import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { assignments, enrollments, files, notifications, submissions } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const submitSchema = z.object({
  answerText: z.string().trim().min(5, "متن پاسخ حداقل ۵ کاراکتر باشد.").max(5000),
  fileId: z.string().uuid().optional().nullable(),
});

/**
 * POST /api/v1/assignments/[id]/submit
 * Accepts a text answer and optionally a file uploaded by the same student
 * through /api/v1/files (purpose=submission). The file is verified server-side
 * for ownership, tenant and type before it is linked.
 */
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("assessments:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه تکلیف نامعتبر است." }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: friendlyZodError(parsed.error, "اطلاعات پاسخ نامعتبر است.") },
      { status: 400 }
    );
  }

  const { tenantId, user } = auth.ctx;
  const [assignment] = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, id), eq(assignments.tenantId, tenantId)))
    .limit(1);
  if (!assignment || assignment.status !== "published") {
    return NextResponse.json({ error: "تکلیف در این سازمان یافت نشد." }, { status: 404 });
  }

  if (new Date() > assignment.dueAt && !assignment.allowResubmission) {
    return NextResponse.json({ error: "مهلت ارسال این تکلیف به پایان رسیده است." }, { status: 409 });
  }

  const [enr] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(eq(enrollments.classId, assignment.classId), eq(enrollments.userId, user.id), eq(enrollments.status, "active"))
    )
    .limit(1);
  if (!enr) return NextResponse.json({ error: "شما در این کلاس ثبت‌نام نشده‌اید." }, { status: 403 });

  let attachmentName: string | null = null;
  let attachmentUrl: string | null = null;
  if (parsed.data.fileId) {
    const [file] = await db
      .select()
      .from(files)
      .where(
        and(
          eq(files.id, parsed.data.fileId),
          eq(files.tenantId, tenantId),
          eq(files.uploadedBy, user.id),
          eq(files.purpose, "submission"),
          isNull(files.deletedAt)
        )
      )
      .limit(1);
    if (!file) {
      return NextResponse.json({ error: "فایل انتخاب‌شده معتبر نیست." }, { status: 400 });
    }
    attachmentName = file.originalName;
    attachmentUrl = `/api/v1/files/${file.id}`;
  }

  const [existing] = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.assignmentId, id), eq(submissions.studentId, user.id)))
    .limit(1);

  if (existing && !assignment.allowResubmission) {
    return NextResponse.json(
      { error: "طبق سیاست استاد، ارسال مجدد برای این تکلیف مجاز نیست." },
      { status: 409 }
    );
  }

  if (existing) {
    const [updated] = await db
      .update(submissions)
      .set({
        answerText: parsed.data.answerText,
        attachmentName: attachmentName ?? existing.attachmentName,
        attachmentUrl: attachmentUrl ?? existing.attachmentUrl,
        status: "resubmitted",
        submittedAt: new Date(),
      })
      .where(eq(submissions.id, existing.id))
      .returning();
    return NextResponse.json({ ok: true, submission: updated });
  }

  const [created] = await db
    .insert(submissions)
    .values({
      tenantId,
      assignmentId: id,
      studentId: user.id,
      answerText: parsed.data.answerText,
      attachmentName,
      attachmentUrl,
      status: "submitted",
    })
    .returning();

  await db.insert(notifications).values({
    tenantId,
    userId: assignment.createdBy ?? user.id,
    title: `پاسخ جدید برای تکلیف «${assignment.title}»`,
    body: `${user.fullName} پاسخ خود را ارسال کرد.`,
    category: "assignment",
    linkUrl: "/app/assignments",
  }).catch(() => undefined);

  return NextResponse.json({ ok: true, submission: created }, { status: 201 });
}
