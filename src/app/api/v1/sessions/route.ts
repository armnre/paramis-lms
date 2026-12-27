import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generatePublicCode, guestFieldsSchema } from "@/lib/guest-access";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { classes, classSessions, courses, enrollments, notifications, users } from "@/db/schema";
import { getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { generateBbbMeetingId, generateBbbPassword } from "@/lib/bbb";
import { getPlatformCapacityConfig, getPlatformCapacitySnapshot } from "@/lib/entitlements";
import { findScheduleConflict } from "@/lib/calculations";
import { getPublicFeatureFlags, isRecordingFeatureEnabled } from "@/lib/features";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("sessions:read");
  if (!auth.ok) return auth.response;

  const { tenantId, user, activeMembership } = auth.ctx;
  const isStaff = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);

  let enrolledClassIds: string[] = [];
  if (!isStaff) {
    const enr = await db
      .select({ classId: enrollments.classId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.tenantId, tenantId),
          eq(enrollments.userId, user.id),
          eq(enrollments.status, "active")
        )
      );
    enrolledClassIds = enr.map((e) => e.classId);
  }

  const [rows, capacity] = await Promise.all([
    !isStaff && enrolledClassIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: classSessions.id,
            classId: classSessions.classId,
            classTitle: classes.title,
            classCode: classes.code,
            courseTitle: courses.title,
            instructorId: classSessions.instructorId,
            instructorName: users.fullName,
            title: classSessions.title,
            description: classSessions.description,
            scheduledStartAt: classSessions.scheduledStartAt,
            durationMinutes: classSessions.durationMinutes,
            status: classSessions.status,
            maxParticipants: classSessions.maxParticipants,
            currentParticipants: classSessions.currentParticipants,
            simulatedParticipants: classSessions.simulatedParticipants,
            peakParticipants: classSessions.peakParticipants,
            recordingEnabled: classSessions.recordingEnabled,
            waitingRoomEnabled: classSessions.waitingRoomEnabled,
            bbbMeetingId: classSessions.bbbMeetingId,
            bbbNode: classSessions.bbbNode,
            accessMode: classSessions.accessMode,
            publicCode: classSessions.publicCode,
            guestFields: classSessions.guestFields,
            hasPasscode: sql<boolean>`${classSessions.guestPasscode} is not null`,
            actualStartAt: classSessions.actualStartAt,
            actualEndAt: classSessions.actualEndAt,
            createdAt: classSessions.createdAt,
          })
          .from(classSessions)
          .innerJoin(classes, eq(classSessions.classId, classes.id))
          .innerJoin(courses, eq(classes.courseId, courses.id))
          .leftJoin(users, eq(classSessions.instructorId, users.id))
          .where(
            isStaff
              ? eq(classSessions.tenantId, tenantId)
              : and(
                  eq(classSessions.tenantId, tenantId),
                  inArray(classSessions.classId, enrolledClassIds)
                )
          )
          .orderBy(desc(classSessions.scheduledStartAt)),
    getPlatformCapacitySnapshot(),
  ]);

  // Never leak other tenants' session details — only aggregate platform room counts!
  const recordingOn = isRecordingFeatureEnabled();
  return NextResponse.json({
    sessions: rows.map((r) => ({
      ...r,
      recordingEnabled: recordingOn && r.recordingEnabled,
      totalParticipants: r.currentParticipants + r.simulatedParticipants,
    })),
    features: getPublicFeatureFlags(),
    platformCapacity: {
      activeLiveRooms: capacity.activeLiveRooms,
      maxConcurrentRooms: capacity.config.maxConcurrentRooms,
      remainingRooms: capacity.remainingRooms,
      maxParticipantsPerRoom: capacity.config.maxParticipantsPerRoom,
      totalCurrentParticipants: capacity.totalCurrentParticipants,
      totalTheoreticalCapacity: capacity.totalTheoreticalCapacity,
      bbbNodeStatus: capacity.config.bbbNodeStatus,
      bbbNodeHost: capacity.config.bbbNodeHost,
    },
  });
}

const createSessionSchema = z.object({
  classId: z.string().uuid("انتخاب کلاس الزامی است."),
  title: z.string().trim().min(3, "عنوان جلسه حداقل ۳ کاراکتر باشد.").max(180),
  description: z.string().trim().max(600).optional().default(""),
  scheduledStartAt: z.string().datetime().or(z.string().min(8)),
  startNow: z.boolean().optional().default(false),
  durationMinutes: z.number().int().min(15).max(300).default(90),
  maxParticipants: z.number().int().min(2).max(50).default(50),
  recordingEnabled: z.boolean().default(true),
  waitingRoomEnabled: z.boolean().default(false),
  accessMode: z.enum(["enrolled", "guest", "both"]).default("enrolled"),
  guestFields: guestFieldsSchema.default([]),
  guestPasscode: z.string().trim().max(32).optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("sessions:create");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: friendlyZodError(parsed.error, "اطلاعات زمان‌بندی جلسه نامعتبر است.") },
      { status: 400 }
    );
  }

  const d = parsed.data;
  // Instant classes start "now" on the server clock, never a client-supplied time.
  const startDate = d.startNow ? new Date() : new Date(d.scheduledStartAt);
  if (Number.isNaN(startDate.getTime())) {
    return NextResponse.json({ error: "تاریخ و ساعت جلسه نامعتبر است." }, { status: 400 });
  }

  // Strictly verify class belongs to active tenant
  const [cls] = await db
    .select()
    .from(classes)
    .where(and(eq(classes.id, d.classId), eq(classes.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!cls) {
    return NextResponse.json({ error: "کلاس انتخاب‌شده در این سازمان یافت نشد." }, { status: 404 });
  }

  // Scheduling integrity: no overlapping live/scheduled sessions for the same class
  // or the same instructor within this organization.
  const instructorId = cls.instructorId ?? auth.ctx.user.id;
  const openSessions = await db
    .select({
      id: classSessions.id,
      classId: classSessions.classId,
      instructorId: classSessions.instructorId,
      scheduledStartAt: classSessions.scheduledStartAt,
      durationMinutes: classSessions.durationMinutes,
    })
    .from(classSessions)
    .where(
      and(
        eq(classSessions.tenantId, auth.ctx.tenantId),
        inArray(classSessions.status, ["scheduled", "live"])
      )
    );
  const clash = findScheduleConflict(
    { start: startDate, durationMinutes: d.durationMinutes },
    openSessions.filter((s) => s.classId === cls.id || s.instructorId === instructorId).map((s) => ({ ...s, start: s.scheduledStartAt }))
  );
  if (clash) {
    return NextResponse.json(
      { error: "این بازه زمانی با جلسه دیگری در همین کلاس یا برای همین مدرس تداخل دارد. زمان دیگری انتخاب کنید." },
      { status: 409 }
    );
  }

  const capConfig = await getPlatformCapacityConfig();
  const safeMax = Math.min(d.maxParticipants, cls.capacity, capConfig.maxParticipantsPerRoom);
  const bbbMeetingId = generateBbbMeetingId(auth.ctx.activeTenant.slug);

  const [created] = await db
    .insert(classSessions)
    .values({
      tenantId: auth.ctx.tenantId,
      classId: cls.id,
      instructorId: cls.instructorId ?? auth.ctx.user.id,
      title: d.title,
      description: d.description,
      scheduledStartAt: startDate,
      durationMinutes: d.durationMinutes,
      status: "scheduled",
      maxParticipants: safeMax,
      recordingEnabled: isRecordingFeatureEnabled() && auth.ctx.activeTenant.plan.recordingEnabled ? d.recordingEnabled : false,
      waitingRoomEnabled: d.waitingRoomEnabled,
      bbbMeetingId,
      bbbModeratorSecret: generateBbbPassword("mod"),
      bbbAttendeeSecret: generateBbbPassword("att"),
      bbbNode: capConfig.bbbNodeHost,
      accessMode: d.accessMode,
      publicCode: d.accessMode === "enrolled" ? null : generatePublicCode(),
      guestFields: d.guestFields,
      guestPasscode: d.guestPasscode ? d.guestPasscode : null,
    })
    .returning();

  // Notify enrolled students
  const enrolled = await db
    .select({ userId: enrollments.userId })
    .from(enrollments)
    .where(and(eq(enrollments.classId, cls.id), eq(enrollments.status, "active")));

  if (enrolled.length > 0) {
    await db.insert(notifications).values(
      enrolled.map((e) => ({
        tenantId: auth.ctx.tenantId,
        userId: e.userId,
        title: `جلسه جدید زمان‌بندی شد: ${d.title}`,
        body: `جلسه آنلاین کلاس «${cls.title}» با مدت ${d.durationMinutes} دقیقه ثبت شد.`,
        category: "session",
        linkUrl: "/app/sessions",
      }))
    );
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "session.scheduled",
    resourceType: "class_session",
    resourceId: created.id,
    details: { title: created.title, bbbMeetingId, maxParticipants: safeMax },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json(
    {
      ok: true,
      session: {
        id: created.id,
        title: created.title,
        status: created.status,
        bbbMeetingId: created.bbbMeetingId,
        maxParticipants: created.maxParticipants,
        scheduledStartAt: created.scheduledStartAt,
        durationMinutes: created.durationMinutes,
        recordingEnabled: created.recordingEnabled,
        accessMode: created.accessMode,
        publicCode: created.publicCode,
        guestFields: created.guestFields,
        guestPasscode: created.guestPasscode,
      },
    },
    { status: 201 }
  );
}
