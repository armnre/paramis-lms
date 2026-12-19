import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignments, notifications, submissions } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";

const gradeSchema = z.object({
  submissionId: z.string().uuid(),
  score: z.number().min(0).max(100),
  feedback: z.string().trim().max(1000).optional().default(""),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("assessments:grade");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه تکلیف نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات نمره‌دهی نامعتبر است.") }, { status: 400 });
  }

  const [assignment] = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, id), eq(assignments.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!assignment) {
    return NextResponse.json({ error: "تکلیف یافت نشد." }, { status: 404 });
  }

  if (parsed.data.score > assignment.maxScore) {
    return NextResponse.json(
      { error: `نمره نمی‌تواند بیشتر از ${assignment.maxScore} باشد.` },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(submissions)
    .set({
      score: parsed.data.score,
      feedback: parsed.data.feedback,
      status: "graded",
      gradedAt: new Date(),
      gradedBy: auth.ctx.user.id,
    })
    .where(
      and(
        eq(submissions.id, parsed.data.submissionId),
        eq(submissions.assignmentId, id),
        eq(submissions.tenantId, auth.ctx.tenantId)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "پاسخ دانشجو یافت نشد." }, { status: 404 });
  }

  await db.insert(notifications).values({
    tenantId: auth.ctx.tenantId,
    userId: updated.studentId,
    title: `نمره تکلیف «${assignment.title}» ثبت شد`,
    body: `نمره شما: ${updated.score} از ${assignment.maxScore}. ${updated.feedback ? `بازخورد استاد: ${updated.feedback}` : ""}`,
    category: "grade",
    linkUrl: "/app/grades",
  });

  return NextResponse.json({ ok: true, submission: updated });
}
