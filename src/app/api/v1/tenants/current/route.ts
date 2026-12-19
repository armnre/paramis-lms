import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tenants } from "@/db/schema";
import { getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { getTenantEntitlements } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth();
  if (!auth.ok) return auth.response;

  const entitlements = await getTenantEntitlements(auth.ctx.tenantId);
  return NextResponse.json({
    tenant: auth.ctx.activeTenant,
    membership: auth.ctx.activeMembership,
    entitlements,
  });
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  logoUrl: z.string().trim().max(300).nullable().optional(),
  customDomain: z.string().trim().max(120).nullable().optional(),
  timezone: z.string().trim().min(3).max(60).optional(),
  brandingJson: z
    .object({
      tagline: z.string().trim().max(120).optional(),
      welcomeMessage: z.string().trim().max(500).optional(),
      website: z.union([z.literal(""), z.string().trim().url("آدرس وب‌سایت باید با https:// شروع شود.").max(200)]).optional(),
      supportEmail: z.union([z.literal(""), z.string().trim().email("ایمیل پشتیبانی معتبر نیست.")]).optional(),
      supportPhone: z.string().trim().max(25).optional(),
      secondaryColor: z.union([z.literal(""), z.string().regex(/^#[0-9a-fA-F]{6}$/)]).optional(),
      coverImageUrl: z.union([z.literal(""), z.string().trim().url().max(400)]).optional(),
      publicPortalEnabled: z.boolean().optional(),
      showUpcomingSessions: z.boolean().optional(),
      showPoweredBy: z.boolean().optional(),
      embedButtonText: z.string().trim().max(40).optional(),
      embedButtonStyle: z.enum(["solid", "outline", "pill"]).optional(),
      allowedEmbedOrigins: z.array(z.string().trim().max(200)).max(20).optional(),
      instagram: z.string().trim().max(60).optional(),
      telegram: z.string().trim().max(60).optional(),
    })
    .optional(),
  policiesJson: z
    .object({
      minAttendancePercent: z.number().min(0).max(100),
      lateThresholdMinutes: z.number().min(0).max(60),
      allowAssignmentResubmission: z.boolean(),
      defaultRecordingEnabled: z.boolean(),
      waitingRoomDefault: z.boolean(),
      allowStudentDownload: z.boolean(),
    })
    .optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireTenantAuth("tenant:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "مقادیر تنظیمات سازمان نامعتبر است.") }, { status: 400 });
  }

  const ent = await getTenantEntitlements(auth.ctx.tenantId);
  if (parsed.data.customDomain && parsed.data.customDomain.length > 0 && !ent.limits.customDomain) {
    return NextResponse.json(
      { error: "اتصال دامنه اختصاصی فقط در پلن سازمانی (Enterprise) فعال است." },
      { status: 403 }
    );
  }

  const updateValues: Partial<typeof tenants.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.name !== undefined) updateValues.name = parsed.data.name;
  if (parsed.data.description !== undefined) updateValues.description = parsed.data.description;
  if (parsed.data.brandColor !== undefined) updateValues.brandColor = parsed.data.brandColor;
  if (parsed.data.logoUrl !== undefined) updateValues.logoUrl = parsed.data.logoUrl || null;
  if (parsed.data.customDomain !== undefined) updateValues.customDomain = parsed.data.customDomain || null;
  if (parsed.data.timezone !== undefined) updateValues.timezone = parsed.data.timezone;
  if (parsed.data.policiesJson !== undefined) updateValues.policiesJson = parsed.data.policiesJson;
  if (parsed.data.brandingJson !== undefined) {
    updateValues.brandingJson = { ...(auth.ctx.activeTenant.brandingJson ?? {}), ...parsed.data.brandingJson };
  }

  const [updated] = await db
    .update(tenants)
    .set(updateValues)
    .where(eq(tenants.id, auth.ctx.tenantId))
    .returning();

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "tenant.settings_updated",
    resourceType: "tenant",
    resourceId: auth.ctx.tenantId,
    details: parsed.data as Record<string, unknown>,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, tenant: updated });
}
