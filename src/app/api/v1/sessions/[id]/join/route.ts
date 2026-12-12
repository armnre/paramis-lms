import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classSessions, enrollments, sessionJoinTokens } from "@/db/schema";
import {
  checkRateLimit,
  generateOpaqueToken,
  getClientIp,
  hashToken,
  isValidUuid,
  requireTenantAuth,
  writeAuditLog,
} from "@/lib/auth";
import { buildBbbJoinSignature } from "@/lib/bbb";
import { getPlatformCapacityConfig } from "@/lib/entitlements";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

/**
 * PRD Section 8 — 9-Step Smart Join Contract:
 * 1. Verify authenticated user identity
 * 2. Verify active tenant & non-suspended status
 * 3. Verify valid tenant membership
 * 4. Verify session belongs strictly to tenant
 * 5. Verify class enrollment (or instructor/admin role)
 * 6. Verify session status is `live`
 * 7. Resolve room role (`moderator` vs `attendee`)
 * 8. Check session participant capacity (max 50)
 * 9. Generate server-side signed BBB checksum + single-use time-limited token
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("sessions:read");
  if (!auth.ok) return auth.response;

  const ip = getClientIp(req);
  if (!checkRateLimit(`join:${auth.ctx.user.id}`, 30, 60_000)) {
    return NextResponse.json({ error: "درخواست‌های ورود بیش از حد مجاز است." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });
  }

  const [session] = await db
    .select()
    .from(classSessions)
    .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!session) {
    return NextResponse.json(
      { error: "جلسه مورد نظر در سازمان جاری یافت نشد (دسترسی بین‌سازمانی مسدود است)." },
      { status: 404 }
    );
  }

  if (session.status !== "live") {
    return NextResponse.json(
      { error: "این جلسه در حال حاضر زنده نیست. منتظر شروع جلسه توسط استاد بمانید." },
      { status: 400 }
    );
  }

  const tenantRole = auth.ctx.activeMembership.role;
  const canModerate =
    isAdminRole(tenantRole) ||
    isInstructorRole(tenantRole) ||
    session.instructorId === auth.ctx.user.id;

  if (!canModerate) {
    const [enrollment] = await db
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.tenantId, auth.ctx.tenantId),
          eq(enrollments.classId, session.classId),
          eq(enrollments.userId, auth.ctx.user.id),
          eq(enrollments.status, "active")
        )
      )
      .limit(1);

    if (!enrollment) {
      return NextResponse.json(
        { error: "شما در کلاس مربوط به این جلسه ثبت‌نام نشده‌اید و اجازه ورود ندارید." },
        { status: 403 }
      );
    }
  }

  const capConfig = await getPlatformCapacityConfig();
  const effectiveMax = Math.min(session.maxParticipants, capConfig.maxParticipantsPerRoom);
  const currentTotal = session.currentParticipants + session.simulatedParticipants;

  if (!canModerate && currentTotal >= effectiveMax) {
    return NextResponse.json(
      { error: `ظرفیت این جلسه آنلاین تکمیل شده است (${currentTotal} از ${effectiveMax} نفر).` },
      { status: 409 }
    );
  }

  const roomRole: "moderator" | "attendee" = canModerate ? "moderator" : "attendee";
  const oneTimeToken = generateOpaqueToken(24);
  const tokenHash = hashToken(oneTimeToken);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes validity

  const signed = buildBbbJoinSignature({
    sessionId: session.id,
    meetingID: session.bbbMeetingId,
    fullName: auth.ctx.user.fullName,
    password: roomRole === "moderator" ? session.bbbModeratorSecret : session.bbbAttendeeSecret,
    userID: auth.ctx.user.id,
    role: roomRole,
    oneTimeToken,
  });

  await db.insert(sessionJoinTokens).values({
    tenantId: auth.ctx.tenantId,
    sessionId: session.id,
    userId: auth.ctx.user.id,
    tokenHash,
    roomRole,
    bbbChecksum: signed.checksum,
    expiresAt,
  });

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "session.join_token_issued",
    resourceType: "class_session",
    resourceId: session.id,
    details: { roomRole, mode: signed.mode },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    sessionId: session.id,
    meetingId: session.bbbMeetingId,
    role: roomRole,
    joinUrl: signed.joinUrl,
    externalBbbUrl: signed.externalUrl ?? null,
    mode: signed.mode,
    checksumPreview: `${signed.checksum.slice(0, 16)}...`,
    expiresAt: expiresAt.toISOString(),
    waitingRoomEnabled: session.waitingRoomEnabled && roomRole === "attendee",
  });
}
