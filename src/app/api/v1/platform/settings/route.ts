import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { getClientIp, requirePlatformAuth, writeAuditLog } from "@/lib/auth";
import { getPlatformCapacityConfig } from "@/lib/entitlements";

const schema = z.object({
  maxConcurrentRooms: z.number().int().min(1).max(20).optional(),
  maxParticipantsPerRoom: z.number().int().min(5).max(200).optional(),
  bbbNodeStatus: z.enum(["healthy", "degraded", "maintenance"]).optional(),
  bbbNodeHost: z.string().trim().min(4).max(120).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requirePlatformAuth(["super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "تنظیمات ظرفیت نامعتبر است.") }, { status: 400 });
  }

  const current = await getPlatformCapacityConfig();
  const next = { ...current, ...parsed.data };

  await db
    .insert(systemSettings)
    .values({ key: "bbb_capacity", valueJson: next, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { valueJson: next, updatedAt: new Date() },
    });

  await writeAuditLog({
    tenantId: null,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "platform",
    action: "platform.bbb_capacity_updated",
    resourceType: "system_settings",
    resourceId: "bbb_capacity",
    details: next,
    ipAddress: getClientIp(req),
  });

  const [saved] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, "bbb_capacity"))
    .limit(1);

  return NextResponse.json({ ok: true, config: saved?.valueJson ?? next });
}
