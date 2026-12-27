import { NextResponse } from "next/server";
import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { authSessions, notifications } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getPlatformCapacitySnapshot, getTenantEntitlements } from "@/lib/entitlements";
import { getPublicFeatureFlags } from "@/lib/features";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { ctx } = auth;
  const now = new Date();

  const [unreadRow, activeSessions, capacity, entitlements] = await Promise.all([
    db
      .select({ value: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, ctx.user.id), eq(notifications.isRead, false))),
    db
      .select({
        id: authSessions.id,
        ipAddress: authSessions.ipAddress,
        userAgent: authSessions.userAgent,
        createdAt: authSessions.createdAt,
        expiresAt: authSessions.expiresAt,
      })
      .from(authSessions)
      .where(
        and(
          eq(authSessions.userId, ctx.user.id),
          isNull(authSessions.revokedAt),
          gt(authSessions.expiresAt, now)
        )
      )
      .orderBy(desc(authSessions.createdAt))
      .limit(10),
    getPlatformCapacitySnapshot(),
    ctx.activeTenant ? getTenantEntitlements(ctx.activeTenant.id) : Promise.resolve(null),
  ]);

  return NextResponse.json({
    sessionId: ctx.sessionId,
    user: ctx.user,
    memberships: ctx.memberships,
    activeTenant: ctx.activeTenant,
    activeMembership: ctx.activeMembership,
    entitlements,
    features: getPublicFeatureFlags(),
    unreadNotifications: Number(unreadRow[0]?.value ?? 0),
    activeSessions: activeSessions.map((s) => ({
      ...s,
      isCurrent: s.id === ctx.sessionId,
    })),
    platformCapacity: {
      activeLiveRooms: capacity.activeLiveRooms,
      maxConcurrentRooms: capacity.config.maxConcurrentRooms,
      remainingRooms: capacity.remainingRooms,
      totalCurrentParticipants: capacity.totalCurrentParticipants,
      totalTheoreticalCapacity: capacity.totalTheoreticalCapacity,
      bbbNodeStatus: capacity.config.bbbNodeStatus,
    },
  });
}
