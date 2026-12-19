import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { classes, enrollments, memberships, notifications } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";

const enrollSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["student", "teaching_assistant", "co_instructor"]).default("student"),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("classes:manage");
  if (!auth.ok) return auth.response;

  const { id: classId } = await context.params;
  if (!isValidUuid(classId)) {
    return NextResponse.json({ error: "شناسه کلاس نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "کاربر انتخاب‌شده نامعتبر است.") }, { status: 400 });
  }

  const [cls] = await db
    .select()
    .from(classes)
    .where(and(eq(classes.id, classId), eq(classes.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!cls) {
    return NextResponse.json({ error: "کلاس در سازمان جاری یافت نشد." }, { status: 404 });
  }

  // Ensure user is a valid member of the same tenant!
  const [member] = await db
    .select()
    .from(memberships)
    .where(
      and(
        eq(memberships.tenantId, auth.ctx.tenantId),
        eq(memberships.userId, parsed.data.userId),
        eq(memberships.status, "active")
      )
    )
    .limit(1);

  if (!member) {
    return NextResponse.json({ error: "کاربر عضو فعال این سازمان نیست." }, { status: 403 });
  }

  const [existing] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.classId, classId), eq(enrollments.userId, parsed.data.userId)))
    .limit(1);

  if (existing) {
    return NextResponse.json({ error: "این کاربر قبلاً در کلاس ثبت‌نام شده است." }, { status: 409 });
  }

  const [cntRow] = await db
    .select({ value: count() })
    .from(enrollments)
    .where(and(eq(enrollments.classId, classId), eq(enrollments.status, "active")));

  if (Number(cntRow?.value ?? 0) >= cls.capacity) {
    return NextResponse.json({ error: `ظرفیت کلاس (${cls.capacity} نفر) تکمیل است.` }, { status: 409 });
  }

  const [created] = await db
    .insert(enrollments)
    .values({
      tenantId: auth.ctx.tenantId,
      classId,
      userId: parsed.data.userId,
      role: parsed.data.role,
      status: "active",
    })
    .returning();

  await db.insert(notifications).values({
    tenantId: auth.ctx.tenantId,
    userId: parsed.data.userId,
    title: `ثبت‌نام در کلاس ${cls.title}`,
    body: `شما در کلاس «${cls.title}» (${cls.scheduleLabel}) ثبت‌نام شدید.`,
    category: "session",
    linkUrl: "/app/classes",
  });

  return NextResponse.json({ ok: true, enrollment: created }, { status: 201 });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("classes:manage");
  if (!auth.ok) return auth.response;

  const { id: classId } = await context.params;
  const userId = new URL(req.url).searchParams.get("userId") ?? "";
  if (!isValidUuid(classId) || !isValidUuid(userId)) {
    return NextResponse.json({ error: "شناسه نامعتبر است." }, { status: 400 });
  }

  await db
    .delete(enrollments)
    .where(
      and(
        eq(enrollments.classId, classId),
        eq(enrollments.userId, userId),
        eq(enrollments.tenantId, auth.ctx.tenantId)
      )
    );

  return NextResponse.json({ ok: true });
}
