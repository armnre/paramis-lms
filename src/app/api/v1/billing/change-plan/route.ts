import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, plans, tenants } from "@/db/schema";
import { getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";

const schema = z.object({
  planCode: z.string().min(2),
  billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("tenant:billing");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "درخواست تغییر اشتراک نامعتبر است.") }, { status: 400 });
  }

  const [targetPlan] = await db
    .select()
    .from(plans)
    .where(eq(plans.code, parsed.data.planCode))
    .limit(1);

  if (!targetPlan || !targetPlan.isActive) {
    return NextResponse.json({ error: "پلن انتخاب‌شده یافت نشد." }, { status: 404 });
  }

  const amount =
    parsed.data.billingCycle === "yearly" ? targetPlan.priceYearlyToman : targetPlan.priceMonthlyToman;
  const endsAt = new Date(
    Date.now() + (parsed.data.billingCycle === "yearly" ? 365 : 30) * 86400_000
  );
  const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const result = await db.transaction(async (tx) => {
    const [updatedTenant] = await tx
      .update(tenants)
      .set({
        planId: targetPlan.id,
        billingCycle: parsed.data.billingCycle,
        subscriptionStatus: "active",
        subscriptionStartsAt: new Date(),
        subscriptionEndsAt: endsAt,
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, auth.ctx.tenantId))
      .returning();

    // Never auto-mark paid without a verified payment gateway callback.
    const [invoice] = await tx
      .insert(invoices)
      .values({
        tenantId: auth.ctx.tenantId,
        planId: targetPlan.id,
        invoiceNumber,
        amountToman: amount,
        billingCycle: parsed.data.billingCycle,
        status: "pending",
        description: `تغییر/تمدید اشتراک به ${targetPlan.nameFa} (${parsed.data.billingCycle === "yearly" ? "سالانه" : "ماهانه"}) — در انتظار پرداخت/تأیید دستی`,
        paidAt: null,
      })
      .returning();

    return { updatedTenant, invoice };
  });

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "subscription.changed",
    resourceType: "tenant",
    resourceId: auth.ctx.tenantId,
    details: { planCode: targetPlan.code, billingCycle: parsed.data.billingCycle, amount },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    plan: targetPlan,
    invoice: result.invoice,
  });
}
