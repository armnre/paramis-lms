import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendanceRecords, classSessions } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";
import { acquireSchedulerLock } from "@/lib/entitlements";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("sessions:read");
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

    if (!session) return { ok: false as const, status: 404, error: "جلسه یافت نشد." };

    const [att] = await tx
      .select()
      .from(attendanceRecords)
      .where(
        and(eq(attendanceRecords.sessionId, id), eq(attendanceRecords.userId, auth.ctx.user.id))
      )
      .limit(1);

    if (att && att.isCurrentlyInRoom) {
      const joinRef = att.lastJoinAt ?? att.firstJoinAt ?? now;
      const addedMinutes = Math.max(1, Math.round((now.getTime() - joinRef.getTime()) / 60000));
      const nextTotal = Math.min(session.durationMinutes, att.totalMinutes + addedMinutes);
      const percent = Math.min(100, Math.round((nextTotal / Math.max(1, session.durationMinutes)) * 100));

      await tx
        .update(attendanceRecords)
        .set({
          lastLeaveAt: now,
          totalMinutes: nextTotal,
          attendancePercent: percent,
          isCurrentlyInRoom: false,
          updatedAt: now,
        })
        .where(eq(attendanceRecords.id, att.id));

      await tx
        .update(classSessions)
        .set({
          currentParticipants: Math.max(0, session.currentParticipants - 1),
        })
        .where(eq(classSessions.id, session.id));

      return { ok: true as const, totalMinutes: nextTotal, attendancePercent: percent };
    }

    return { ok: true as const, totalMinutes: att?.totalMinutes ?? 0, attendancePercent: att?.attendancePercent ?? 0 };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
