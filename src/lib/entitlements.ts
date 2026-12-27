import { and, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  classes,
  classSessions,
  courses,
  memberships,
  plans,
  recordings,
  systemSettings,
  tenants,
} from "@/db/schema";
import { isRecordingFeatureEnabled } from "@/lib/features";

export interface PlatformCapacityConfig {
  maxConcurrentRooms: number;
  maxParticipantsPerRoom: number;
  bbbNodeStatus: "healthy" | "degraded" | "maintenance";
  bbbNodeHost: string;
}

export interface PlatformCapacitySnapshot {
  config: PlatformCapacityConfig;
  activeLiveRooms: number;
  remainingRooms: number;
  totalCurrentParticipants: number;
  totalTheoreticalCapacity: number;
  utilizationPercent: number;
  liveSessions: Array<{
    id: string;
    tenantId: string;
    tenantName: string;
    tenantSlug: string;
    tenantColor: string;
    title: string;
    currentParticipants: number;
    maxParticipants: number;
    recordingEnabled: boolean;
    bbbNode: string;
    actualStartAt: Date | null;
  }>;
}

export async function getPlatformCapacityConfig(): Promise<PlatformCapacityConfig> {
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, "bbb_capacity"))
    .limit(1);

  const val = row?.valueJson ?? {};
  return {
    maxConcurrentRooms: Number(val.maxConcurrentRooms ?? 3),
    maxParticipantsPerRoom: Number(val.maxParticipantsPerRoom ?? 50),
    bbbNodeStatus:
      val.bbbNodeStatus === "degraded" || val.bbbNodeStatus === "maintenance"
        ? val.bbbNodeStatus
        : "healthy",
    bbbNodeHost: String(val.bbbNodeHost ?? "bbb-node-01.paramistech.ir"),
  };
}

export async function getPlatformCapacitySnapshot(): Promise<PlatformCapacitySnapshot> {
  const config = await getPlatformCapacityConfig();

  const liveRows = await db
    .select({
      id: classSessions.id,
      tenantId: classSessions.tenantId,
      tenantName: tenants.name,
      tenantSlug: tenants.slug,
      tenantColor: tenants.brandColor,
      title: classSessions.title,
      currentParticipants: classSessions.currentParticipants,
      simulatedParticipants: classSessions.simulatedParticipants,
      maxParticipants: classSessions.maxParticipants,
      recordingEnabled: classSessions.recordingEnabled,
      bbbNode: classSessions.bbbNode,
      actualStartAt: classSessions.actualStartAt,
    })
    .from(classSessions)
    .innerJoin(tenants, eq(classSessions.tenantId, tenants.id))
    .where(eq(classSessions.status, "live"));

  const liveSessions = liveRows.map((s) => ({
    id: s.id,
    tenantId: s.tenantId,
    tenantName: s.tenantName,
    tenantSlug: s.tenantSlug,
    tenantColor: s.tenantColor,
    title: s.title,
    currentParticipants: s.currentParticipants + s.simulatedParticipants,
    maxParticipants: Math.min(s.maxParticipants, config.maxParticipantsPerRoom),
    recordingEnabled: s.recordingEnabled,
    bbbNode: s.bbbNode,
    actualStartAt: s.actualStartAt,
  }));

  const activeLiveRooms = liveSessions.length;
  const totalCurrentParticipants = liveSessions.reduce((acc, s) => acc + s.currentParticipants, 0);
  const totalTheoreticalCapacity = config.maxConcurrentRooms * config.maxParticipantsPerRoom;

  return {
    config,
    activeLiveRooms,
    remainingRooms: Math.max(0, config.maxConcurrentRooms - activeLiveRooms),
    totalCurrentParticipants,
    totalTheoreticalCapacity,
    utilizationPercent:
      totalTheoreticalCapacity > 0
        ? Math.min(100, Math.round((totalCurrentParticipants / totalTheoreticalCapacity) * 100))
        : 0,
    liveSessions,
  };
}

export interface TenantEntitlementSummary {
  plan: typeof plans.$inferSelect;
  usage: {
    usersCount: number;
    classesCount: number;
    coursesCount: number;
    liveRoomsCount: number;
    recordingsCount: number;
    storageUsedMb: number;
    storageLimitMb: number;
  };
  limits: {
    maxUsers: number;
    maxClasses: number;
    maxConcurrentRooms: number;
    maxParticipantsPerRoom: number;
    storageLimitGb: number;
    recordingEnabled: boolean;
    customBranding: boolean;
    customDomain: boolean;
    aiGatewayEnabled: boolean;
  };
}

export async function getTenantEntitlements(tenantId: string): Promise<TenantEntitlementSummary> {
  const [tenantRow] = await db
    .select({ tenant: tenants, plan: plans })
    .from(tenants)
    .innerJoin(plans, eq(tenants.planId, plans.id))
    .where(eq(tenants.id, tenantId))
    .limit(1);

  if (!tenantRow) {
    throw new Error("Tenant not found");
  }

  const [
    [userCountRow],
    [classCountRow],
    [courseCountRow],
    [liveCountRow],
    [recCountRow],
  ] = await Promise.all([
    db
      .select({ value: count() })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.status, "active"))),
    db
      .select({ value: count() })
      .from(classes)
      .where(and(eq(classes.tenantId, tenantId), isNull(classes.deletedAt))),
    db
      .select({ value: count() })
      .from(courses)
      .where(and(eq(courses.tenantId, tenantId), isNull(courses.deletedAt))),
    db
      .select({ value: count() })
      .from(classSessions)
      .where(and(eq(classSessions.tenantId, tenantId), eq(classSessions.status, "live"))),
    db.select({ value: count() }).from(recordings).where(eq(recordings.tenantId, tenantId)),
  ]);

  const { plan, tenant } = tenantRow;
  const storageLimitMb = plan.storageLimitGb * 1024;

  return {
    plan,
    usage: {
      usersCount: Number(userCountRow?.value ?? 0),
      classesCount: Number(classCountRow?.value ?? 0),
      coursesCount: Number(courseCountRow?.value ?? 0),
      liveRoomsCount: Number(liveCountRow?.value ?? 0),
      recordingsCount: isRecordingFeatureEnabled() ? Number(recCountRow?.value ?? 0) : 0,
      storageUsedMb: tenant.storageUsedMb,
      storageLimitMb,
    },
    limits: {
      maxUsers: plan.maxUsers,
      maxClasses: plan.maxClasses,
      maxConcurrentRooms: plan.maxConcurrentRooms,
      maxParticipantsPerRoom: plan.maxParticipantsPerRoom,
      storageLimitGb: plan.storageLimitGb,
      recordingEnabled: isRecordingFeatureEnabled() && plan.recordingEnabled,
      customBranding: plan.customBranding,
      customDomain: plan.customDomain,
      aiGatewayEnabled: plan.aiGatewayEnabled,
    },
  };
}

export async function checkCanAddUsers(tenantId: string, addCount = 1): Promise<{ ok: boolean; error?: string }> {
  const ent = await getTenantEntitlements(tenantId);
  if (ent.usage.usersCount + addCount > ent.limits.maxUsers) {
    return {
      ok: false,
      error: `سقف تعداد کاربران فعال پلن «${ent.plan.nameFa}» (${ent.limits.maxUsers} کاربر) تکمیل شده است. لطفاً پلن سازمان را ارتقا دهید.`,
    };
  }
  return { ok: true };
}

export async function checkCanAddClass(tenantId: string): Promise<{ ok: boolean; error?: string }> {
  const ent = await getTenantEntitlements(tenantId);
  if (ent.usage.classesCount + 1 > ent.limits.maxClasses) {
    return {
      ok: false,
      error: `سقف تعداد کلاس‌های فعال پلن «${ent.plan.nameFa}» (${ent.limits.maxClasses} کلاس) تکمیل شده است.`,
    };
  }
  return { ok: true };
}

export async function checkCanAddStorage(
  tenantId: string,
  additionalMb: number
): Promise<{ ok: boolean; error?: string }> {
  const ent = await getTenantEntitlements(tenantId);
  if (ent.usage.storageUsedMb + additionalMb > ent.usage.storageLimitMb) {
    return {
      ok: false,
      error: `فضای ذخیره‌سازی پلن «${ent.plan.nameFa}» (${ent.limits.storageLimitGb} گیگابایت) کافی نیست.`,
    };
  }
  return { ok: true };
}

/**
 * Acquires a PostgreSQL transaction advisory lock specifically for the Central BBB
 * Live Room Scheduler so two concurrent tenants can never double-book the 3rd live slot.
 */
export async function acquireSchedulerLock(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0]
): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(948271635)`);
}
