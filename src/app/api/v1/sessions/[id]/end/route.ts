import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendanceRecords, classSessions, recordings } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { endBbbMeeting } from "@/lib/bbb";
import { acquireSchedulerLock } from "@/lib/entitlements";
import { isRecordingFeatureEnabled } from "@/lib/features";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("sessions:moderate");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });
  }

  const now = new Date();

  const result = await db.transaction(async (tx) => {
    await acquireSchedulerLock(tx);

    const [session] = await tx
      .select()
      .from(classSessions)
      .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
      .limit(1);

    if (!session) {
      return { ok: false as const, status: 404, error: "جلسه یافت نشد." };
    }
    if (session.status !== "live") {
      return { ok: false as const, status: 400, error: "این جلسه در حال حاضر زنده نیست." };
    }

    // Finalize attendance for everyone still inside the room
    const activeAtts = await tx
      .select()
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.sessionId, id), eq(attendanceRecords.isCurrentlyInRoom, true)));

    for (const att of activeAtts) {
      const joinRef = att.lastJoinAt ?? att.firstJoinAt ?? now;
      const added = Math.max(1, Math.round((now.getTime() - joinRef.getTime()) / 60000));
      const totalMin = Math.min(session.durationMinutes, att.totalMinutes + added);
      const percent = Math.min(100, Math.round((totalMin / Math.max(1, session.durationMinutes)) * 100));
      await tx
        .update(attendanceRecords)
        .set({
          lastLeaveAt: now,
          totalMinutes: totalMin,
          attendancePercent: percent,
          isCurrentlyInRoom: false,
          updatedAt: now,
        })
        .where(eq(attendanceRecords.id, att.id));
    }

    // End session & immediately release platform concurrent room capacity
    const [ended] = await tx
      .update(classSessions)
      .set({
        status: "ended",
        actualEndAt: now,
        currentParticipants: 0,
        simulatedParticipants: 0,
      })
      .where(eq(classSessions.id, session.id))
      .returning();

    let createdRecording = null;
    if (isRecordingFeatureEnabled() && session.recordingEnabled) {
      const startRef = session.actualStartAt ?? session.scheduledStartAt;
      const actualDuration = Math.max(
        5,
        Math.min(240, Math.round((now.getTime() - startRef.getTime()) / 60000) || session.durationMinutes)
      );
      const recId = `rec-${session.bbbMeetingId}-${Date.now().toString().slice(-5)}`;
      const [rec] = await tx
        .insert(recordings)
        .values({
          tenantId: auth.ctx.tenantId,
          sessionId: session.id,
          classId: session.classId,
          bbbRecordId: recId,
          title: `ضبط کامل: ${session.title}`,
          status: "processing",
          durationMinutes: actualDuration,
          sizeMb: Math.round(actualDuration * 4.8),
          playbackFormat: "presentation",
          published: true,
          summaryText: "فایل ضبط (صوت، اسلاید، چت و تخته) در صف پردازش و همگام‌سازی BigBlueButton قرار گرفت.",
        })
        .returning();
      createdRecording = rec;
    }

    return { ok: true as const, session: ended, recording: createdRecording };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await endBbbMeeting({
    meetingID: result.session.bbbMeetingId,
    moderatorPW: result.session.bbbModeratorSecret,
  });

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "session.ended_capacity_released",
    resourceType: "class_session",
    resourceId: result.session.id,
    details: { recordingQueued: Boolean(result.recording) },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    session: { id: result.session.id, status: "ended" },
    recording: result.recording,
  });
}
