import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, memberships, plans, tenants, users } from "@/db/schema";
import {
  generateTemporaryPassword,
  getClientIp,
  hashPassword,
  requirePlatformAuth,
  writeAuditLog,
} from "@/lib/auth";

const createTenantSchema = z.object({
  name: z.string().trim().min(3).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{2,28}[a-z0-9]$/, "زیردامنه باید بین ۴ تا ۳۰ کاراکتر انگلیسی کوچک باشد."),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4F46E5"),
  planCode: z.string().default("starter"),
  description: z.string().trim().max(300).optional().default(""),
  ownerFullName: z.string().trim().min(3).max(100),
  ownerEmail: z.string().trim().toLowerCase().email(),
  ownerPassword: z.string().min(8).max(128).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requirePlatformAuth(["super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: friendlyZodError(parsed.error, "اطلاعات سازمان جدید نامعتبر است.") },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const [dup] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, d.slug)).limit(1);
  if (dup) {
    return NextResponse.json({ error: "این زیردامنه قبلاً ثبت شده است." }, { status: 409 });
  }

  const [plan] = await db.select().from(plans).where(eq(plans.code, d.planCode)).limit(1);
  if (!plan) {
    return NextResponse.json({ error: "پلن انتخاب‌شده یافت نشد." }, { status: 400 });
  }

  // Explicit password, or a generated temporary one returned once to the platform admin.
  const generatedPassword = d.ownerPassword ? null : generateTemporaryPassword();
  const pwHash = await hashPassword((d.ownerPassword ?? generatedPassword)!);

  const created = await db.transaction(async (tx) => {
    const [tenant] = await tx
      .insert(tenants)
      .values({
        name: d.name,
        slug: d.slug,
        brandColor: d.brandColor,
        description: d.description || `فضای کاری سازمانی ${d.name}`,
        planId: plan.id,
        status: "active",
        subscriptionStatus: "active",
        billingCycle: "monthly",
        subscriptionEndsAt: new Date(Date.now() + 30 * 86400_000),
      })
      .returning();

    let [owner] = await tx.select().from(users).where(eq(users.email, d.ownerEmail)).limit(1);
    if (!owner) {
      const [inserted] = await tx
        .insert(users)
        .values({
          email: d.ownerEmail,
          passwordHash: pwHash,
          fullName: d.ownerFullName,
          platformRole: "none",
        })
        .returning();
      owner = inserted;
    }

    await tx.insert(memberships).values({
      tenantId: tenant.id,
      userId: owner.id,
      role: "org_owner",
      status: "active",
    });

    await tx.insert(invoices).values({
      tenantId: tenant.id,
      planId: plan.id,
      invoiceNumber: `INV-P-${Date.now().toString().slice(-6)}`,
      amountToman: plan.priceMonthlyToman,
      billingCycle: "monthly",
      status: "paid",
      description: `ایجاد سازمان توسط مدیر کل پلتفرم — ${plan.nameFa}`,
      paidAt: new Date(),
    });

    return tenant;
  });

  await writeAuditLog({
    tenantId: created.id,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "platform",
    action: "tenant.provisioned_by_admin",
    resourceType: "tenant",
    resourceId: created.id,
    details: { slug: created.slug, planCode: d.planCode, ownerEmail: d.ownerEmail },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json(
    {
      ok: true,
      tenant: created,
      temporaryPassword: generatedPassword ?? undefined,
    },
    { status: 201 }
  );
}
