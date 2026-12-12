import { NextResponse } from "next/server";
import { asc, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { courses, plans, tenants, users } from "@/db/schema";
import { getPlatformCapacitySnapshot } from "@/lib/entitlements";
import { isExternalBbbConfigured } from "@/lib/bbb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [planRows, capacity, [tenantCount], [userCount], [courseCount], sampleTenants] =
      await Promise.all([
        db.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.sortOrder)),
        getPlatformCapacitySnapshot(),
        db.select({ value: count() }).from(tenants).where(isNull(tenants.deletedAt)),
        db.select({ value: count() }).from(users),
        db.select({ value: count() }).from(courses).where(isNull(courses.deletedAt)),
        db
          .select({
            id: tenants.id,
            slug: tenants.slug,
            name: tenants.name,
            description: tenants.description,
            brandColor: tenants.brandColor,
            status: tenants.status,
            customDomain: tenants.customDomain,
          })
          .from(tenants)
          .where(isNull(tenants.deletedAt))
          .limit(6),
      ]);

    return NextResponse.json({
      plans: planRows,
      stats: {
        tenantsCount: Number(tenantCount?.value ?? 0),
        usersCount: Number(userCount?.value ?? 0),
        coursesCount: Number(courseCount?.value ?? 0),
        activeLiveRooms: capacity.activeLiveRooms,
        maxConcurrentRooms: capacity.config.maxConcurrentRooms,
        maxParticipantsPerRoom: capacity.config.maxParticipantsPerRoom,
        totalCurrentParticipants: capacity.totalCurrentParticipants,
        totalTheoreticalCapacity: capacity.totalTheoreticalCapacity,
        bbbNodeStatus: capacity.config.bbbNodeStatus,
        bbbNodeHost: capacity.config.bbbNodeHost,
        bbbMode: isExternalBbbConfigured() ? "external_bbb" : "paramis_smart_room",
      },
      sampleTenants,
    });
  } catch (err) {
    console.error("Public overview error:", err);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات عمومی پلتفرم" }, { status: 500 });
  }
}
