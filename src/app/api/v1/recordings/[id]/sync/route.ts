import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { classSessions, enrollments, notifications, recordings, tenants } from "@/db/schema";
import { getBbbRecordings, isExternalBbbConfigured } from "@/lib/bbb";
import { isRecordingFeatureEnabled } from "@/lib/features";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("recordings:manage");
  if (!auth.ok) return auth.response;

  if (!isRecordingFeatureEnabled()) {
    return NextResponse.json({ error: "قابلیت ضبط کلاس در حال حاضر غیرفعال است." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه ضبط نامعتبر است." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(recordings)
    .where(and(eq(recordings.id, id), eq(recordings.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "ضبط مورد نظر در سازمان جاری یافت نشد." }, { status: 404 });
  }

  const wasReady = existing.status === "ready";
  let finalSize = existing.sizeMb > 0 ? existing.sizeMb : 320;
  let playbackUrl: string | null = existing.playbackUrl ?? null;
  let durationMinutes = existing.durationMinutes;

  // With a real BBB server, only publish once the server has actually finished processing.
  if (isExternalBbbConfigured()) {
    const [session] = await db
      .select({ meetingId: classSessions.bbbMeetingId })
      .from(classSessions)
      .where(and(eq(classSessions.id, existing.sessionId), eq(classSessions.tenantId, auth.ctx.tenantId)))
      .limit(1);
    const found = session ? await getBbbRecordings(session.meetingId) : [];
    const rec = found.find((r) => r.recordID === existing.bbbRecordId) ?? found[0];
    if (!rec?.url) {
      await db
        .update(recordings)
        .set({ status: "processing", retryCount: existing.retryCount + 1, updatedAt: new Date() })
        .where(and(eq(recordings.id, id), eq(recordings.tenantId, auth.ctx.tenantId)));
      return NextResponse.json(
        { error: "ضبط هنوز روی سرور کلاس آماده نشده است. چند دقیقه بعد دوباره تلاش کنید." },
        { status: 409 }
      );
    }
    playbackUrl = rec.url;
    if (rec.startTime && rec.endTime) durationMinutes = Math.max(1, Math.round((rec.endTime - rec.startTime) / 60000));
    finalSize = existing.sizeMb > 0 ? existing.sizeMb : Math.max(20, durationMinutes * 4);
  }

  const [updated] = await db
    .update(recordings)
    .set({
      status: "ready",
      sizeMb: finalSize,
      playbackUrl,
      durationMinutes,
      retryCount: existing.retryCount + 1,
      summaryText:
        existing.summaryText.includes("در حال پردازش") || existing.summaryText.includes("در صف پردازش")
          ? "بازپخش تعاملی BigBlueButton شامل اسلایدها، صوت، رویدادهای تخته هوشمند و چت کلاس با موفقیت همگام‌سازی و منتشر شد."
          : existing.summaryText,
      updatedAt: new Date(),
    })
    .where(and(eq(recordings.id, id), eq(recordings.tenantId, auth.ctx.tenantId)))
    .returning();

  if (!wasReady) {
    await db
      .update(tenants)
      .set({ storageUsedMb: sql`${tenants.storageUsedMb} + ${finalSize}` })
      .where(eq(tenants.id, auth.ctx.tenantId));

    const enrolled = await db
      .select({ userId: enrollments.userId })
      .from(enrollments)
      .where(and(eq(enrollments.classId, existing.classId), eq(enrollments.status, "active")));

    if (enrolled.length > 0) {
      await db.insert(notifications).values(
        enrolled.map((e) => ({
          tenantId: auth.ctx.tenantId,
          userId: e.userId,
          title: "ضبط جلسه آماده مشاهده است",
          body: `فایل بازپخش «${existing.title}» در آرشیو ضبط‌ها منتشر شد.`,
          category: "recording",
          linkUrl: "/app/recordings",
        }))
      );
    }
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "recording.synced",
    resourceType: "recording",
    resourceId: id,
    details: { status: "ready", sizeMb: finalSize },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, recording: updated });
}
