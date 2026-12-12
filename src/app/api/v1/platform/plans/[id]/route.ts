import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { getClientIp, isValidUuid, requirePlatformAuth, writeAuditLog } from "@/lib/auth";

const patchPlanSchema = z.object({
  priceMonthlyToman: z.number().min(0).optional(),
  priceYearlyToman: z.number().min(0).optional(),
  maxUsers: z.number().int().min(1).max(100000).optional(),
  maxClasses: z.number().int().min(1).max(10000).optional(),
  maxConcurrentRooms: z.number().int().min(1).max(50).optional(),
  storageLimitGb: z.number().int().min(1).max(50000).optional(),
  aiGatewayEnabled: z.boolean().optional(),
  customBranding: z.boolean().optional(),
  customDomain: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePlatformAuth(["super_admin", "billing_admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه پلن نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "مقادیر پلن نامعتبر است." }, { status: 400 });
  }

  const [updated] = await db
    .update(plans)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(plans.id, id))
    .returning();

  if (!updated) return NextResponse.json({ error: "پلن یافت نشد." }, { status: 404 });

  await writeAuditLog({
    tenantId: null,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "platform",
    action: "plan.entitlements_updated",
    resourceType: "plan",
    resourceId: id,
    details: { code: updated.code, ...parsed.data },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, plan: updated });
}
