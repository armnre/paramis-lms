import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, gte, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { classSessions, classes, tenants, users } from "@/db/schema";

export const dynamic = "force-dynamic";

/** Public portal data for an organization: branding + upcoming open (guest) sessions. */
export async function GET(_req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return NextResponse.json({ error: "آدرس نامعتبر است." }, { status: 404 });
  const [t] = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
  const b = t?.brandingJson ?? {};
  if (!t || t.status === "suspended" || b.publicPortalEnabled === false) {
    return NextResponse.json({ error: "این آموزشگاه صفحه عمومی فعالی ندارد." }, { status: 404 });
  }
  const since = new Date(Date.now() - 3 * 3600 * 1000);
  const sessions =
    b.showUpcomingSessions === false
      ? []
      : await db
          .select({
            title: classSessions.title,
            classTitle: classes.title,
            instructorName: users.fullName,
            scheduledStartAt: classSessions.scheduledStartAt,
            durationMinutes: classSessions.durationMinutes,
            status: classSessions.status,
            publicCode: classSessions.publicCode,
          })
          .from(classSessions)
          .innerJoin(classes, eq(classSessions.classId, classes.id))
          .leftJoin(users, eq(classSessions.instructorId, users.id))
          .where(
            and(
              eq(classSessions.tenantId, t.id),
              inArray(classSessions.status, ["scheduled", "live"]),
              ne(classSessions.accessMode, "enrolled"),
              gte(classSessions.scheduledStartAt, since)
            )
          )
          .orderBy(asc(classSessions.scheduledStartAt))
          .limit(12);

  return NextResponse.json({
    tenant: {
      name: t.name,
      slug: t.slug,
      description: t.description,
      logoUrl: t.logoUrl,
      brandColor: t.brandColor,
      branding: {
        tagline: b.tagline ?? "",
        welcomeMessage: b.welcomeMessage ?? "",
        website: b.website ?? "",
        supportEmail: b.supportEmail ?? "",
        supportPhone: b.supportPhone ?? "",
        secondaryColor: b.secondaryColor ?? "",
        coverImageUrl: b.coverImageUrl ?? "",
        showPoweredBy: b.showPoweredBy !== false,
        embedButtonText: b.embedButtonText ?? "",
        instagram: b.instagram ?? "",
        telegram: b.telegram ?? "",
      },
    },
    sessions: sessions.filter((s) => s.publicCode),
  });
}
