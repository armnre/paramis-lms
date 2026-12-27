import { NextRequest, NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { classSessions, enrollments, notifications } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { createBbbMeeting } from "@/lib/bbb";
import { acquireSchedulerLock, getPlatformCapacityConfig } from "@/lib/entitlements";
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

  const capConfig = await getPlatformCapacityConfig();
  if (capConfig.bbbNodeStatus === "maintenance") {
    return NextResponse.json(
      { error: "سرور BigBlueButton در حال حاضر در وضعیت تعمیرات است. محتوای آموزشی و تکالیف همچنان در دسترس هستند." },
      { status: 503 }
    );
  }

  const tenantMaxRooms = auth.ctx.activeTenant.plan.maxConcurrentRooms;

  const outcome = await db.transaction(async (tx) => {
    // Central Platform Scheduler lock prevents race conditions across all tenants
    await acquireSchedulerLock(tx);

    const [session] = await tx
      .select()
      .from(classSessions)
      .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
      .limit(1);

    if (!session) {
      return { ok: false as const, status: 404, error: "جلسه در سازمان جاری یافت نشد." };
    }

    if (session.status === "live") {
      return { ok: true as const, alreadyLive: true, session };
    }

    if (session.status !== "scheduled") {
      return { ok: false as const, status: 400, error: "فقط جلسات زمان‌بندی‌شده قابل شروع هستند." };
    }

    // 1. Check platform-wide concurrent live room cap (default: 3)
    const [globalLive] = await tx
      .select({ value: count() })
      .from(classSessions)
      .where(eq(classSessions.status, "live"));

    const globalLiveCount = Number(globalLive?.value ?? 0);
    if (globalLiveCount >= capConfig.maxConcurrentRooms) {
      return {
        ok: false as const,
        status: 409,
        error: `ظرفیت جلسات هم‌زمان کل پلتفرم تکمیل است (${globalLiveCount} از ${capConfig.maxConcurrentRooms} اتاق زنده فعال). پس از پایان یکی از کلاس‌ها مجدداً تلاش کنید.`,
      };
    }

    // 2. Check tenant subscription concurrent room entitlement
    const [tenantLive] = await tx
      .select({ value: count() })
      .from(classSessions)
      .where(and(eq(classSessions.tenantId, auth.ctx.tenantId), eq(classSessions.status, "live")));

    const tenantLiveCount = Number(tenantLive?.value ?? 0);
    if (tenantLiveCount >= tenantMaxRooms) {
      return {
        ok: false as const,
        status: 409,
        error: `سهمیه جلسات هم‌زمان پلن «${auth.ctx.activeTenant.plan.nameFa}» (${tenantMaxRooms} اتاق) پر شده است. برای برگزاری کلاس هم‌زمان بیشتر پلن سازمان را ارتقا دهید.`,
      };
    }

    const [updated] = await tx
      .update(classSessions)
      .set({
        status: "live",
        actualStartAt: new Date(),
        bbbNode: capConfig.bbbNodeHost,
      })
      .where(eq(classSessions.id, session.id))
      .returning();

    return { ok: true as const, alreadyLive: false, session: updated };
  });

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }

  const session = outcome.session;
  const bbbResult = await createBbbMeeting({
    meetingID: session.bbbMeetingId,
    name: session.title,
    moderatorPW: session.bbbModeratorSecret,
    attendeePW: session.bbbAttendeeSecret,
    maxParticipants: Math.min(session.maxParticipants, capConfig.maxParticipantsPerRoom),
    record: isRecordingFeatureEnabled() && session.recordingEnabled,
    durationMinutes: session.durationMinutes,
    guestPolicy: session.waitingRoomEnabled ? "ASK_MODERATOR" : "ALWAYS_ACCEPT",
    tenantId: auth.ctx.tenantId,
    sessionId: session.id,
  });

  if (!outcome.alreadyLive) {
    const enrolled = await db
      .select({ userId: enrollments.userId })
      .from(enrollments)
      .where(and(eq(enrollments.classId, session.classId), eq(enrollments.status, "active")));

    if (enrolled.length > 0) {
      await db.insert(notifications).values(
        enrolled.map((e) => ({
          tenantId: auth.ctx.tenantId,
          userId: e.userId,
          title: `کلاس آنلاین آغاز شد: ${session.title}`,
          body: "هم‌اکنون می‌توانید با ورود هوشمند (Smart Join) وارد اتاق BigBlueButton شوید.",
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
      action: "session.started",
      resourceType: "class_session",
      resourceId: session.id,
      details: {
        bbbMeetingId: session.bbbMeetingId,
        mode: bbbResult.mode,
        bbbNode: session.bbbNode,
      },
      ipAddress: getClientIp(req),
    });
  }

  return NextResponse.json({
    ok: true,
    session: {
      id: session.id,
      status: session.status,
      bbbMeetingId: session.bbbMeetingId,
      actualStartAt: session.actualStartAt,
      bbbMode: bbbResult.mode,
    },
  });
}
