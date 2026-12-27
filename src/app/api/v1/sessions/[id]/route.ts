import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  attendanceRecords,
  classes,
  classSessions,
  courses,
  enrollments,
  notifications,
  users,
} from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { isExternalBbbConfigured } from "@/lib/bbb";
import { findScheduleConflict } from "@/lib/calculations";
import { getPublicFeatureFlags, isRecordingFeatureEnabled } from "@/lib/features";
import { formatJalaliDate } from "@/lib/format";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("sessions:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });
  }

  const [session] = await db
    .select({
      id: classSessions.id,
      tenantId: classSessions.tenantId,
      classId: classSessions.classId,
      classTitle: classes.title,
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
      actualStartAt: classSessions.actualStartAt,
      actualEndAt: classSessions.actualEndAt,
    })
    .from(classSessions)
    .innerJoin(classes, eq(classSessions.classId, classes.id))
    .innerJoin(courses, eq(classes.courseId, courses.id))
    .leftJoin(users, eq(classSessions.instructorId, users.id))
    .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!session) {
    return NextResponse.json({ error: "جلسه مورد نظر در سازمان شما یافت نشد." }, { status: 404 });
  }

  const isStaff =
    isAdminRole(auth.ctx.activeMembership.role) || isInstructorRole(auth.ctx.activeMembership.role);

  if (!isStaff) {
    const [enr] = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.classId, session.classId),
          eq(enrollments.userId, auth.ctx.user.id),
          eq(enrollments.status, "active")
        )
      )
      .limit(1);
    if (!enr) {
      return NextResponse.json({ error: "شما در این کلاس ثبت‌نام نشده‌اید." }, { status: 403 });
    }
  }

  const participants = await db
    .select({
      userId: users.id,
      fullName: users.fullName,
      status: attendanceRecords.status,
      isCurrentlyInRoom: attendanceRecords.isCurrentlyInRoom,
      totalMinutes: attendanceRecords.totalMinutes,
      firstJoinAt: attendanceRecords.firstJoinAt,
    })
    .from(attendanceRecords)
    .innerJoin(users, eq(attendanceRecords.userId, users.id))
    .where(
      and(eq(attendanceRecords.sessionId, session.id), eq(attendanceRecords.tenantId, auth.ctx.tenantId))
    );

  const recordingOn = isRecordingFeatureEnabled();
  return NextResponse.json({
    session: {
      ...session,
      recordingEnabled: recordingOn && session.recordingEnabled,
      totalParticipants: session.currentParticipants + session.simulatedParticipants,
    },
    participants,
    canModerate: isStaff || session.instructorId === auth.ctx.user.id,
    bbbMode: isExternalBbbConfigured() ? "external_bbb" : "paramis_smart_room",
    bbbConfigured: isExternalBbbConfigured(),
    features: getPublicFeatureFlags(),
  });
}

const patchSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  recordingEnabled: z.boolean().optional(),
  waitingRoomEnabled: z.boolean().optional(),
  scheduledStartAt: z.string().datetime({ offset: true }).optional(),
  durationMinutes: z.number().int().min(15).max(300).optional(),
  status: z.literal("cancelled").optional(),
});

/**
 * PATCH /api/v1/sessions/[id]
 * - reschedule (scheduledStartAt / durationMinutes) for scheduled sessions, with overlap check
 * - cancel (status=cancelled) for scheduled sessions
 * Students and notifications: enrolled students are notified of time changes and cancellations.
 */
export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("sessions:create");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "مقادیر نامعتبر است.") }, { status: 400 });
  }
  const body = parsed.data;

  const [existing] = await db
    .select()
    .from(classSessions)
    .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "جلسه یافت نشد." }, { status: 404 });
  }

  const isOwnerInstructor = existing.instructorId === auth.ctx.user.id;
  const isStaff = isAdminRole(auth.ctx.activeMembership.role) || isInstructorRole(auth.ctx.activeMembership.role);
  if (!isStaff && !isOwnerInstructor) {
    return NextResponse.json({ error: "شما مجوز ویرایش این جلسه را ندارید." }, { status: 403 });
  }

  const timeChange = body.scheduledStartAt !== undefined || body.durationMinutes !== undefined;
  if ((timeChange || body.status === "cancelled") && existing.status !== "scheduled") {
    return NextResponse.json(
      { error: "فقط جلسات زمان‌بندی‌شده را می‌توان جابه‌جا یا لغو کرد." },
      { status: 409 }
    );
  }

  const newStart = body.scheduledStartAt ? new Date(body.scheduledStartAt) : existing.scheduledStartAt;
  const newDuration = body.durationMinutes ?? existing.durationMinutes;
  if (Number.isNaN(newStart.getTime())) {
    return NextResponse.json({ error: "زمان جلسه نامعتبر است." }, { status: 400 });
  }

  if (timeChange) {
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
          inArray(classSessions.status, ["scheduled", "live"]),
          ne(classSessions.id, id)
        )
      );
    const clash = findScheduleConflict(
      { start: newStart, durationMinutes: newDuration },
      openSessions
        .filter((s) => s.classId === existing.classId || s.instructorId === existing.instructorId)
        .map((s) => ({ ...s, start: s.scheduledStartAt }))
    );
    if (clash) {
      return NextResponse.json(
        { error: "زمان جدید با جلسه دیگری در همین کلاس یا برای همین مدرس تداخل دارد." },
        { status: 409 }
      );
    }
  }

  const [updated] = await db
    .update(classSessions)
    .set({
      title: body.title ?? existing.title,
      recordingEnabled: isRecordingFeatureEnabled() ? (body.recordingEnabled ?? existing.recordingEnabled) : false,
      waitingRoomEnabled: body.waitingRoomEnabled ?? existing.waitingRoomEnabled,
      scheduledStartAt: newStart,
      durationMinutes: newDuration,
      status: body.status === "cancelled" ? "cancelled" : existing.status,
    })
    .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
    .returning();

  if (timeChange || body.status === "cancelled") {
    const [cls] = await db.select({ title: classes.title }).from(classes).where(eq(classes.id, existing.classId)).limit(1);
    const enrolled = await db
      .select({ userId: enrollments.userId })
      .from(enrollments)
      .where(and(eq(enrollments.classId, existing.classId), eq(enrollments.status, "active")));
    if (enrolled.length > 0) {
      const cancelled = body.status === "cancelled";
      await db.insert(notifications).values(
        enrolled.map((e) => ({
          tenantId: auth.ctx.tenantId,
          userId: e.userId,
          title: cancelled ? `لغو جلسه: ${updated.title}` : `تغییر زمان جلسه: ${updated.title}`,
          body: cancelled
            ? `جلسه «${updated.title}» در کلاس «${cls?.title ?? ""}» لغو شد.`
            : `زمان جلسه «${updated.title}» در کلاس «${cls?.title ?? ""}» به ${formatJalaliDate(
                updated.scheduledStartAt,
                { withTime: true }
              )} تغییر کرد.`,
          category: "session",
          linkUrl: "/app/sessions",
        }))
      );
    }
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: body.status === "cancelled" ? "session.cancelled" : "session.updated",
    resourceType: "class_session",
    resourceId: id,
    details: {
      rescheduled: timeChange,
      from: existing.scheduledStartAt.toISOString(),
      to: updated.scheduledStartAt.toISOString(),
    },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, session: updated });
}
