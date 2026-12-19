import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { announcements, memberships, notifications, users } from "@/db/schema";
import { requireAuth, requireTenantAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const userNotifs = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, auth.ctx.user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  const tenantAnnouncements = auth.ctx.activeTenant
    ? await db
        .select({
          id: announcements.id,
          title: announcements.title,
          body: announcements.body,
          targetRole: announcements.targetRole,
          pinned: announcements.pinned,
          authorName: users.fullName,
          createdAt: announcements.createdAt,
        })
        .from(announcements)
        .leftJoin(users, eq(announcements.authorId, users.id))
        .where(eq(announcements.tenantId, auth.ctx.activeTenant.id))
        .orderBy(desc(announcements.pinned), desc(announcements.createdAt))
        .limit(20)
    : [];

  return NextResponse.json({
    notifications: userNotifs,
    announcements: tenantAnnouncements,
  });
}

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(1200),
  targetRole: z.enum(["all", "student", "instructor"]).default("all"),
  channel: z.enum(["in_app", "email", "sms", "telegram", "pwa"]).default("in_app"),
  pinned: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("announcements:create");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "متن اطلاعیه نامعتبر است.") }, { status: 400 });
  }

  const d = parsed.data;
  const [created] = await db
    .insert(announcements)
    .values({
      tenantId: auth.ctx.tenantId,
      authorId: auth.ctx.user.id,
      title: d.title,
      body: d.body,
      targetRole: d.targetRole,
      pinned: d.pinned,
    })
    .returning();

  const members = await db
    .select({ userId: memberships.userId, role: memberships.role })
    .from(memberships)
    .where(and(eq(memberships.tenantId, auth.ctx.tenantId), eq(memberships.status, "active")));

  const targets = members.filter((m) => {
    if (d.targetRole === "all") return true;
    if (d.targetRole === "student") return m.role === "student";
    if (d.targetRole === "instructor") return m.role === "instructor" || m.role === "teaching_assistant";
    return true;
  });

  if (targets.length > 0) {
    await db.insert(notifications).values(
      targets.map((t) => ({
        tenantId: auth.ctx.tenantId,
        userId: t.userId,
        title: d.title,
        body: d.body,
        category: "announcement",
        channel: d.channel,
        linkUrl: "/app/notifications",
      }))
    );
  }

  return NextResponse.json({ ok: true, announcement: created, recipientsCount: targets.length }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => ({}));
  if (typeof body.id === "string") {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, body.id), eq(notifications.userId, auth.ctx.user.id)));
  } else {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, auth.ctx.user.id));
  }

  return NextResponse.json({ ok: true });
}
