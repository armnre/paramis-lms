import { NextResponse } from "next/server";
import { asc, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  classes,
  classSessions,
  courses,
  invoices,
  memberships,
  plans,
  readinessChecklist,
  recordings,
  tenants,
  users,
} from "@/db/schema";
import { getRlsStatus } from "@/db/rls";
import { requirePlatformAuth } from "@/lib/auth";
import { getPlatformCapacitySnapshot } from "@/lib/entitlements";
import { isExternalBbbConfigured } from "@/lib/bbb";
import { isRecordingFeatureEnabled } from "@/lib/features";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePlatformAuth();
  if (!auth.ok) return auth.response;

  const [
    tenantRows,
    planRows,
    capacity,
    memberCounts,
    classCounts,
    courseCounts,
    liveCounts,
    allInvoices,
    [totalUsersRow],
    [totalRecRow],
    recentLogs,
    checklist,
    rlsTables,
  ] = await Promise.all([
    db
      .select({
        id: tenants.id,
        slug: tenants.slug,
        name: tenants.name,
        description: tenants.description,
        brandColor: tenants.brandColor,
        customDomain: tenants.customDomain,
        status: tenants.status,
        subscriptionStatus: tenants.subscriptionStatus,
        billingCycle: tenants.billingCycle,
        subscriptionEndsAt: tenants.subscriptionEndsAt,
        storageUsedMb: tenants.storageUsedMb,
        planId: tenants.planId,
        planCode: plans.code,
        planNameFa: plans.nameFa,
        storageLimitGb: plans.storageLimitGb,
        maxUsers: plans.maxUsers,
        maxClasses: plans.maxClasses,
        maxConcurrentRooms: plans.maxConcurrentRooms,
        createdAt: tenants.createdAt,
      })
      .from(tenants)
      .innerJoin(plans, eq(tenants.planId, plans.id))
      .where(isNull(tenants.deletedAt))
      .orderBy(desc(tenants.createdAt)),
    db.select().from(plans).orderBy(asc(plans.sortOrder)),
    getPlatformCapacitySnapshot(),
    db
      .select({ tenantId: memberships.tenantId, cnt: count() })
      .from(memberships)
      .where(eq(memberships.status, "active"))
      .groupBy(memberships.tenantId),
    db
      .select({ tenantId: classes.tenantId, cnt: count() })
      .from(classes)
      .where(isNull(classes.deletedAt))
      .groupBy(classes.tenantId),
    db
      .select({ tenantId: courses.tenantId, cnt: count() })
      .from(courses)
      .where(isNull(courses.deletedAt))
      .groupBy(courses.tenantId),
    db
      .select({ tenantId: classSessions.tenantId, cnt: count() })
      .from(classSessions)
      .where(eq(classSessions.status, "live"))
      .groupBy(classSessions.tenantId),
    db.select().from(invoices).orderBy(desc(invoices.createdAt)),
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(recordings),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(30),
    db.select().from(readinessChecklist).orderBy(asc(readinessChecklist.sortOrder)),
    getRlsStatus().catch(() => []),
  ]);

  const mMap = new Map(memberCounts.map((r) => [r.tenantId, Number(r.cnt)]));
  const clMap = new Map(classCounts.map((r) => [r.tenantId, Number(r.cnt)]));
  const coMap = new Map(courseCounts.map((r) => [r.tenantId, Number(r.cnt)]));
  const lMap = new Map(liveCounts.map((r) => [r.tenantId, Number(r.cnt)]));

  const totalRevenueToman = allInvoices
    .filter((i) => i.status === "paid")
    .reduce((acc, i) => acc + Number(i.amountToman), 0);

  const totalStorageMb = tenantRows.reduce((acc, t) => acc + t.storageUsedMb, 0);

  return NextResponse.json({
    kpis: {
      totalTenants: tenantRows.length,
      activeTenants: tenantRows.filter((t) => t.status === "active").length,
      suspendedTenants: tenantRows.filter((t) => t.status === "suspended").length,
      totalUsers: Number(totalUsersRow?.value ?? 0),
      totalCourses: courseCounts.reduce((a, b) => a + Number(b.cnt), 0),
      totalClasses: classCounts.reduce((a, b) => a + Number(b.cnt), 0),
      totalRecordings: isRecordingFeatureEnabled() ? Number(totalRecRow?.value ?? 0) : 0,
      totalStorageMb,
      totalRevenueToman,
    },
    capacity,
    bbbMode: isExternalBbbConfigured() ? "external_bbb" : "paramis_smart_room",
    tenants: tenantRows.map((t) => ({
      ...t,
      usersCount: mMap.get(t.id) ?? 0,
      classesCount: clMap.get(t.id) ?? 0,
      coursesCount: coMap.get(t.id) ?? 0,
      liveRoomsCount: lMap.get(t.id) ?? 0,
    })),
    plans: planRows,
    auditLogs: recentLogs,
    checklist,
    rlsStatus: {
      protectedCount: rlsTables.filter((t) => t.rlsEnabled).length,
      totalTables: rlsTables.length,
      tables: rlsTables,
    },
  });
}
