import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attendanceRecords, classSessions, tenants, type TenantPolicies } from "@/db/schema";
import { isValidUuid, writeAuditLog } from "@/lib/auth";
import { attendanceStatus, parseBbbAnalytics, participationScore, verifyBbbJwt } from "@/lib/participation";

/**
 * BigBlueButton learning-analytics callback (meta_analytics-callback-url).
 * Called by the BBB server once a meeting ends; auth is the HS512 JWT signed
 * with BBB_SHARED_SECRET, so no user cookie is involved.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.BBB_SHARED_SECRET || "";
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!verifyBbbJwt(token, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }

  const { meetingId, attendees } = parseBbbAnalytics(body);
  if (!meetingId) return NextResponse.json({ error: "missing meeting id" }, { status: 400 });

  const [session] = await db.select().from(classSessions).where(eq(classSessions.bbbMeetingId, meetingId)).limit(1);
  if (!session) return NextResponse.json({ ok: true, ignored: "unknown meeting" });

  const [tenant] = await db.select({ policies: tenants.policiesJson }).from(tenants).where(eq(tenants.id, session.tenantId)).limit(1);
  const lateMin = (tenant?.policies as Partial<TenantPolicies> | null)?.lateThresholdMinutes ?? 10;
  const startMs = (session.actualStartAt ?? session.scheduledStartAt).getTime();
  const dur = Math.max(1, session.durationMinutes);

  let updated = 0;
  for (const a of attendees) {
    if (!isValidUuid(a.extId) || a.moderator) continue;
    const firstJoin = a.joins.length ? Math.min(...a.joins) : undefined;
    const lastLeave = a.lefts.length ? Math.max(...a.lefts) : undefined;
    const totalMinutes = Math.min(dur, Math.round(a.duration / 60));
    const attendancePercent = Math.min(100, Math.round((totalMinutes / dur) * 100));
    const values = {
      status: attendanceStatus(firstJoin, startMs, lateMin),
      firstJoinAt: firstJoin ? new Date(firstJoin) : null,
      lastJoinAt: a.joins.length ? new Date(Math.max(...a.joins)) : null,
      lastLeaveAt: lastLeave ? new Date(lastLeave) : null,
      totalMinutes,
      attendancePercent,
      joinCount: a.joins.length,
      lateMinutes: firstJoin ? Math.max(0, Math.round((firstJoin - startMs) / 60000)) : 0,
      isCurrentlyInRoom: false,
      chatCount: a.chats,
      talkSeconds: Math.round(a.talkSeconds),
      raiseHandCount: a.raiseHands,
      pollVotes: a.pollVotes,
      participationScore: participationScore({ attendancePercent, talkSeconds: a.talkSeconds, chats: a.chats, raiseHands: a.raiseHands, pollVotes: a.pollVotes }),
      source: "bbb",
      updatedAt: new Date(),
    };
    try {
      await db
        .insert(attendanceRecords)
        .values({ tenantId: session.tenantId, sessionId: session.id, classId: session.classId, userId: a.extId, ...values })
        .onConflictDoUpdate({ target: [attendanceRecords.sessionId, attendanceRecords.userId], set: values });
      updated++;
    } catch (err) {
      console.error("[bbb-analytics] skip attendee", a.extId, err);
    }
  }

  await writeAuditLog({
    tenantId: session.tenantId,
    actorUserId: null,
    actorName: "BigBlueButton",
    scope: "tenant",
    action: "session.analytics_synced",
    resourceType: "class_session",
    resourceId: session.id,
    details: { attendees: attendees.length, updated },
    ipAddress: undefined,
  }).catch(() => {});

  return NextResponse.json({ ok: true, updated });
}
