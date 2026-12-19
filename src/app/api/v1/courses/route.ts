import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { classes, courses, departments, memberships, users } from "@/db/schema";
import { getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("courses:read");
  if (!auth.ok) return auth.response;

  const { tenantId, activeMembership } = auth.ctx;
  const canSeeDrafts = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);

  const courseRows = await db
    .select({
      id: courses.id,
      code: courses.code,
      title: courses.title,
      description: courses.description,
      coverImage: courses.coverImage,
      status: courses.status,
      startDate: courses.startDate,
      endDate: courses.endDate,
      prerequisites: courses.prerequisites,
      syllabusJson: courses.syllabusJson,
      progressPercent: courses.progressPercent,
      leadInstructorId: courses.leadInstructorId,
      instructorName: users.fullName,
      departmentId: courses.departmentId,
      departmentName: departments.name,
      createdAt: courses.createdAt,
    })
    .from(courses)
    .leftJoin(users, eq(courses.leadInstructorId, users.id))
    .leftJoin(departments, eq(courses.departmentId, departments.id))
    .where(and(eq(courses.tenantId, tenantId), isNull(courses.deletedAt)))
    .orderBy(desc(courses.createdAt));

  const classCounts = await db
    .select({ courseId: classes.courseId, cnt: count() })
    .from(classes)
    .where(and(eq(classes.tenantId, tenantId), isNull(classes.deletedAt)))
    .groupBy(classes.courseId);

  const countMap = new Map(classCounts.map((c) => [c.courseId, Number(c.cnt)]));

  const instructors = await db
    .select({ id: users.id, fullName: users.fullName, role: memberships.role })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(and(eq(memberships.tenantId, tenantId), eq(memberships.status, "active")));

  const filtered = courseRows
    .filter((c) => (canSeeDrafts ? true : c.status === "published"))
    .map((c) => ({
      ...c,
      classesCount: countMap.get(c.id) ?? 0,
    }));

  return NextResponse.json({
    courses: filtered,
    instructors: instructors.filter((i) =>
      ["instructor", "org_owner", "org_admin", "academic_manager"].includes(i.role)
    ),
  });
}

const createCourseSchema = z.object({
  code: z.string().trim().min(2).max(24),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional().default(""),
  coverImage: z
    .enum(["/images/course-ai.jpg", "/images/course-web.jpg", "/images/course-business.jpg"])
    .optional()
    .default("/images/course-ai.jpg"),
  leadInstructorId: z.string().uuid().optional().nullable(),
  prerequisites: z.string().trim().max(300).optional().default(""),
  status: z.enum(["draft", "published", "archived"]).optional().default("published"),
  progressPercent: z.number().min(0).max(100).optional().default(0),
  syllabusJson: z
    .array(
      z.object({
        order: z.number(),
        title: z.string(),
        topics: z.array(z.string()),
        durationHours: z.number(),
      })
    )
    .optional()
    .default([]),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("courses:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createCourseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: friendlyZodError(parsed.error, "اطلاعات دوره نامعتبر است.") },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const [dup] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(eq(courses.tenantId, auth.ctx.tenantId), eq(courses.code, d.code)))
    .limit(1);

  if (dup) {
    return NextResponse.json({ error: "کد دوره در این سازمان تکراری است." }, { status: 409 });
  }

  const [created] = await db
    .insert(courses)
    .values({
      tenantId: auth.ctx.tenantId,
      code: d.code,
      title: d.title,
      description: d.description,
      coverImage: d.coverImage,
      leadInstructorId: d.leadInstructorId || auth.ctx.user.id,
      prerequisites: d.prerequisites,
      status: d.status,
      progressPercent: d.progressPercent,
      syllabusJson:
        d.syllabusJson.length > 0
          ? d.syllabusJson
          : [
              { order: 1, title: "آشنایی و مفاهیم پایه", topics: ["مقدمه", "ساختار دوره"], durationHours: 4 },
              { order: 2, title: "مباحث تخصصی و پروژه عملی", topics: ["پیاده‌سازی", "ارزیابی نهایی"], durationHours: 8 },
            ],
      startDate: new Date(),
      endDate: new Date(Date.now() + 60 * 86400_000),
    })
    .returning();

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "course.created",
    resourceType: "course",
    resourceId: created.id,
    details: { code: created.code, title: created.title },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, course: created }, { status: 201 });
}
