import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { classes, courses, enrollments, memberships, users } from "@/db/schema";
import { getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { checkCanAddClass, getPlatformCapacityConfig } from "@/lib/entitlements";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("classes:read");
  if (!auth.ok) return auth.response;

  const { tenantId, user, activeMembership } = auth.ctx;

  const classRows = await db
    .select({
      id: classes.id,
      code: classes.code,
      title: classes.title,
      courseId: classes.courseId,
      courseTitle: courses.title,
      courseCode: courses.code,
      instructorId: classes.instructorId,
      instructorName: users.fullName,
      capacity: classes.capacity,
      scheduleLabel: classes.scheduleLabel,
      termName: classes.termName,
      allowEarlyJoinMinutes: classes.allowEarlyJoinMinutes,
      status: classes.status,
      createdAt: classes.createdAt,
    })
    .from(classes)
    .innerJoin(courses, eq(classes.courseId, courses.id))
    .leftJoin(users, eq(classes.instructorId, users.id))
    .where(and(eq(classes.tenantId, tenantId), isNull(classes.deletedAt)))
    .orderBy(desc(classes.createdAt));

  const enrollmentRows = await db
    .select({
      id: enrollments.id,
      classId: enrollments.classId,
      userId: enrollments.userId,
      role: enrollments.role,
      status: enrollments.status,
      fullName: users.fullName,
      email: users.email,
      enrolledAt: enrollments.enrolledAt,
    })
    .from(enrollments)
    .innerJoin(users, eq(enrollments.userId, users.id))
    .where(eq(enrollments.tenantId, tenantId));

  const byClass = new Map<string, typeof enrollmentRows>();
  for (const e of enrollmentRows) {
    const list = byClass.get(e.classId) ?? [];
    list.push(e);
    byClass.set(e.classId, list);
  }

  const isStaff = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);

  const visible = classRows
    .map((c) => {
      const roster = byClass.get(c.id) ?? [];
      const isEnrolled = roster.some((r) => r.userId === user.id && r.status === "active");
      return {
        ...c,
        enrolledCount: roster.filter((r) => r.role === "student" && r.status === "active").length,
        isEnrolled,
        roster: isStaff ? roster : [],
      };
    })
    .filter((c) => (isStaff ? true : c.isEnrolled));

  const tenantStudents = isStaff
    ? await db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          role: memberships.role,
        })
        .from(memberships)
        .innerJoin(users, eq(memberships.userId, users.id))
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.status, "active")))
    : [];

  return NextResponse.json({
    classes: visible,
    members: tenantStudents,
  });
}

const createClassSchema = z.object({
  courseId: z.string().uuid("انتخاب دوره الزامی است."),
  code: z.string().trim().min(2).max(28),
  title: z.string().trim().min(3).max(160),
  instructorId: z.string().uuid().optional().nullable(),
  capacity: z.number().int().min(1).max(50).default(50),
  scheduleLabel: z.string().trim().min(3).max(160),
  termName: z.string().trim().max(80).optional().default("ترم بهار ۱۴۰۵"),
  allowEarlyJoinMinutes: z.number().int().min(0).max(60).optional().default(15),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("classes:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: friendlyZodError(parsed.error, "اطلاعات کلاس نامعتبر است.") },
      { status: 400 }
    );
  }

  const quota = await checkCanAddClass(auth.ctx.tenantId);
  if (!quota.ok) {
    return NextResponse.json({ error: quota.error }, { status: 409 });
  }

  // Verify course belongs strictly to same tenant!
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(eq(courses.id, parsed.data.courseId), eq(courses.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "دوره انتخاب‌شده در سازمان شما یافت نشد." }, { status: 404 });
  }

  const capConfig = await getPlatformCapacityConfig();
  const safeCapacity = Math.min(parsed.data.capacity, capConfig.maxParticipantsPerRoom);

  const [dup] = await db
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.tenantId, auth.ctx.tenantId), eq(classes.code, parsed.data.code)))
    .limit(1);

  if (dup) {
    return NextResponse.json({ error: "کد کلاس در این سازمان تکراری است." }, { status: 409 });
  }

  const [created] = await db
    .insert(classes)
    .values({
      tenantId: auth.ctx.tenantId,
      courseId: parsed.data.courseId,
      code: parsed.data.code,
      title: parsed.data.title,
      instructorId: parsed.data.instructorId || auth.ctx.user.id,
      capacity: safeCapacity,
      scheduleLabel: parsed.data.scheduleLabel,
      termName: parsed.data.termName,
      allowEarlyJoinMinutes: parsed.data.allowEarlyJoinMinutes,
    })
    .returning();

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "class.created",
    resourceType: "class",
    resourceId: created.id,
    details: { code: created.code, capacity: created.capacity },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, class: created }, { status: 201 });
}
