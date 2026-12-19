import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendanceRecords, classSessions, sessionJoinTokens } from "@/db/schema";
import { hashToken, isValidUuid, requireTenantAuth } from "@/lib/auth";
import { buildBbbJoinSignature } from "@/lib/bbb";
import { acquireSchedulerLock, getPlatformCapacityConfig } from "@/lib/entitlements";

const enterSchema = z.object({
  token: z.string().min(10),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("sessions:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = enterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "توکن ورود امنیتی الزامی است.") }, { status: 400 });
  }

  const tokenHash = hashToken(parsed.data.token);
  const now = new Date();
  const capConfig = await getPlatformCapacityConfig();

  const result = await db.transaction(async (tx) => {
    await acquireSchedulerLock(tx);

    const [tokenRow] = await tx
      .select()
      .from(sessionJoinTokens)
      .where(
        and(
          eq(sessionJoinTokens.tokenHash, tokenHash),
          eq(sessionJoinTokens.sessionId, id),
          eq(sessionJoinTokens.tenantId, auth.ctx.tenantId),
          eq(sessionJoinTokens.userId, auth.ctx.user.id)
        )
      )
      .limit(1);

    if (!tokenRow) {
      return { ok: false as const, status: 403, error: "لینک ورود نامعتبر است یا متعلق به شما نیست." };
    }
    if (tokenRow.usedAt) {
      return {
        ok: false as const,
        status: 410,
        error: "این لینک ورود یک‌بارمصرف قبلاً استفاده شده است. برای ورود مجدد از صفحه کلاس‌های آنلاین اقدام کنید.",
      };
    }
    if (tokenRow.expiresAt <= now) {
      return { ok: false as const, status: 410, error: "اعتبار لینک ورود منقضی شده است." };
    }

    const [session] = await tx
      .select()
      .from(classSessions)
      .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
      .limit(1);

    if (!session || session.status !== "live") {
      return { ok: false as const, status: 400, error: "این جلسه به پایان رسیده یا فعال نیست." };
    }

    const [existingAtt] = await tx
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.sessionId, session.id),
          eq(attendanceRecords.userId, auth.ctx.user.id)
        )
      )
      .limit(1);

    const alreadyInRoom = Boolean(existingAtt?.isCurrentlyInRoom);
    const effectiveMax = Math.min(session.maxParticipants, capConfig.maxParticipantsPerRoom);
    const totalNow = session.currentParticipants + session.simulatedParticipants;

    if (!alreadyInRoom && tokenRow.roomRole !== "moderator" && totalNow >= effectiveMax) {
      return {
        ok: false as const,
        status: 409,
        error: `ظرفیت کلاس (${effectiveMax} نفر) تکمیل شده است.`,
      };
    }

    // Consume one-time token (replay protection)
    await tx
      .update(sessionJoinTokens)
      .set({ usedAt: now })
      .where(eq(sessionJoinTokens.id, tokenRow.id));

    const nextCurrent = alreadyInRoom ? session.currentParticipants : session.currentParticipants + 1;
    const nextTotal = nextCurrent + session.simulatedParticipants;
    const nextPeak = Math.max(session.peakParticipants, nextTotal);

    await tx
      .update(classSessions)
      .set({
        currentParticipants: nextCurrent,
        peakParticipants: nextPeak,
      })
      .where(eq(classSessions.id, session.id));

    // Calculate late threshold from tenant policies
    const lateThreshold = auth.ctx.activeTenant.policiesJson?.lateThresholdMinutes ?? 10;
    const startRef = session.actualStartAt ?? session.scheduledStartAt;
    const diffMinutes = Math.max(0, Math.floor((now.getTime() - startRef.getTime()) / 60000));
    const isLate = diffMinutes > lateThreshold && tokenRow.roomRole === "attendee";

    if (!existingAtt) {
      await tx.insert(attendanceRecords).values({
        tenantId: auth.ctx.tenantId,
        sessionId: session.id,
        classId: session.classId,
        userId: auth.ctx.user.id,
        status: isLate ? "late" : "present",
        firstJoinAt: now,
        lastJoinAt: now,
        joinCount: 1,
        isCurrentlyInRoom: true,
        lateMinutes: isLate ? diffMinutes : 0,
        updatedAt: now,
      });
    } else {
      await tx
        .update(attendanceRecords)
        .set({
          lastJoinAt: now,
          joinCount: existingAtt.joinCount + 1,
          isCurrentlyInRoom: true,
          updatedAt: now,
        })
        .where(eq(attendanceRecords.id, existingAtt.id));
    }

    return {
      ok: true as const,
      roomRole: tokenRow.roomRole,
      checksum: tokenRow.bbbChecksum.slice(0, 16),
      externalUrl: buildBbbJoinSignature({
        sessionId: session.id,
        meetingID: session.bbbMeetingId,
        fullName: auth.ctx.user.fullName,
        password: tokenRow.roomRole === "moderator" ? session.bbbModeratorSecret : session.bbbAttendeeSecret,
        userID: auth.ctx.user.id,
        role: tokenRow.roomRole === "moderator" ? "moderator" : "attendee",
        oneTimeToken: "consumed",
      }).externalUrl ?? null,
      totalParticipants: nextTotal,
      maxParticipants: effectiveMax,
      isLate,
    };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
