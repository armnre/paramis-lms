import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { plans, tenants } from "@/db/schema";
import { getClientIp, isValidUuid, requirePlatformAuth, writeAuditLog } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["active", "suspended", "trial"]).optional(),
  planCode: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePlatformAuth(["super_admin", "billing_admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه سازمان نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "اطلاعات ویرایش سازمان نامعتبر است." }, { status: 400 });
  }

  const updates: Partial<typeof tenants.$inferInsert> = { updatedAt: new Date() };
  if (parsed.data.status) {
    updates.status = parsed.data.status;
    updates.subscriptionStatus = parsed.data.status === "suspended" ? "suspended" : "active";
  }
  if (parsed.data.planCode) {
    const [plan] = await db.select().from(plans).where(eq(plans.code, parsed.data.planCode)).limit(1);
    if (!plan) return NextResponse.json({ error: "پلن یافت نشد." }, { status: 404 });
    updates.planId = plan.id;
  }

  const [updated] = await db
    .update(tenants)
    .set(updates)
    .where(eq(tenants.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "سازمان یافت نشد." }, { status: 404 });
  }

  await writeAuditLog({
    tenantId: id,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "platform",
    action: "tenant.status_or_plan_updated",
    resourceType: "tenant",
    resourceId: id,
    details: parsed.data as Record<string, unknown>,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, tenant: updated });
}
