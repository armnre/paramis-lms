import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, plans } from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { getTenantEntitlements } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("tenant:billing");
  if (!auth.ok) return auth.response;

  const [entitlements, allPlans, invoiceRows] = await Promise.all([
    getTenantEntitlements(auth.ctx.tenantId),
    db.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.sortOrder)),
    db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        amountToman: invoices.amountToman,
        billingCycle: invoices.billingCycle,
        status: invoices.status,
        description: invoices.description,
        paidAt: invoices.paidAt,
        createdAt: invoices.createdAt,
        planNameFa: plans.nameFa,
      })
      .from(invoices)
      .innerJoin(plans, eq(invoices.planId, plans.id))
      .where(eq(invoices.tenantId, auth.ctx.tenantId))
      .orderBy(desc(invoices.createdAt)),
  ]);

  return NextResponse.json({
    tenant: {
      id: auth.ctx.activeTenant.id,
      name: auth.ctx.activeTenant.name,
      slug: auth.ctx.activeTenant.slug,
      subscriptionStatus: auth.ctx.activeTenant.subscriptionStatus,
      billingCycle: auth.ctx.activeTenant.billingCycle,
      subscriptionEndsAt: auth.ctx.activeTenant.subscriptionEndsAt,
    },
    entitlements,
    plans: allPlans,
    invoices: invoiceRows,
  });
}
