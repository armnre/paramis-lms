import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validatePasswordPolicy } from "@/lib/calculations";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { invoices, memberships, notifications, plans, tenants, users } from "@/db/schema";
import {
  attachSessionCookie,
  checkRateLimit,
  createAuthSession,
  getClientIp,
  hashPassword,
  writeAuditLog,
} from "@/lib/auth";

const registerTenantSchema = z.object({
  organizationName: z.string().trim().min(3, "نام سازمان حداقل ۳ کاراکتر باشد.").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{2,28}[a-z0-9]$/, "زیردامنه فقط شامل حروف انگلیسی کوچک، عدد و خط تیره باشد (۴ تا ۳۰ کاراکتر)."),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4F46E5"),
  planCode: z.enum(["starter", "professional", "enterprise"]).default("starter"),
  billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
  description: z.string().trim().max(300).optional().default(""),
  ownerFullName: z.string().trim().min(3, "نام و نام خانوادگی مدیر الزامی است."),
  ownerEmail: z.string().trim().toLowerCase().email("ایمیل معتبر وارد کنید."),
  ownerPhone: z.string().trim().optional().default(""),
  ownerPassword: z.string().superRefine((v, ctx) => {
    const err = validatePasswordPolicy(v);
    if (err) ctx.addIssue({ code: "custom", message: err });
  }),
});

const RESERVED_SLUGS = new Set(["www", "app", "api", "admin", "platform", "status", "docs", "lms", "bbb"]);

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`register:${ip}`, 10, 60_000)) {
    return NextResponse.json({ error: "تعداد درخواست‌های ثبت‌نام بیش از حد مجاز است." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = registerTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: friendlyZodError(parsed.error, "اطلاعات ثبت‌نام نامعتبر است.") },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (RESERVED_SLUGS.has(d.slug)) {
      return NextResponse.json({ error: "این زیردامنه رزرو شده است. نام دیگری انتخاب کنید." }, { status: 409 });
    }

    const [existingSlug] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, d.slug)).limit(1);
    if (existingSlug) {
      return NextResponse.json({ error: "این زیردامنه قبلاً ثبت شده است." }, { status: 409 });
    }

    const [existingUser] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.ownerEmail)).limit(1);
    if (existingUser) {
      return NextResponse.json({ error: "حسابی با این ایمیل قبلاً وجود دارد." }, { status: 409 });
    }

    const [selectedPlan] = await db.select().from(plans).where(eq(plans.code, d.planCode)).limit(1);
    if (!selectedPlan) {
      return NextResponse.json({ error: "پلن انتخاب‌شده یافت نشد." }, { status: 400 });
    }

    const passwordHash = await hashPassword(d.ownerPassword);
    const endsAt = new Date(Date.now() + (d.billingCycle === "yearly" ? 365 : 30) * 86400_000);
    const amount = d.billingCycle === "yearly" ? selectedPlan.priceYearlyToman : selectedPlan.priceMonthlyToman;

    const result = await db.transaction(async (tx) => {
      const [newTenant] = await tx
        .insert(tenants)
        .values({
          slug: d.slug,
          name: d.organizationName,
          description: d.description || `فضای آموزشی اختصاصی ${d.organizationName}`,
          brandColor: d.brandColor,
          planId: selectedPlan.id,
          status: "active",
          subscriptionStatus: "trial",
          billingCycle: d.billingCycle,
          subscriptionEndsAt: endsAt,
          storageUsedMb: 0,
        })
        .returning();
      await tx.execute(sql`SELECT set_config('app.current_tenant_id', ${newTenant.id}, true)`);

      const [newOwner] = await tx
        .insert(users)
        .values({
          email: d.ownerEmail,
          phone: d.ownerPhone || null,
          passwordHash,
          fullName: d.ownerFullName,
          platformRole: "none",
        })
        .returning();

      await tx.insert(memberships).values({
        tenantId: newTenant.id,
        userId: newOwner.id,
        role: "org_owner",
        status: "active",
      });

      const invoiceNum = `INV-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
      // Payments are NEVER auto-marked paid without a verified gateway callback.
      // New subscriptions start as trial with a pending (manual) invoice.
      await tx.insert(invoices).values({
        tenantId: newTenant.id,
        planId: selectedPlan.id,
        invoiceNumber: invoiceNum,
        amountToman: amount,
        billingCycle: d.billingCycle,
        status: "pending",
        description: `فعال‌سازی دوره آزمایشی و اشتراک ${selectedPlan.nameFa} — در انتظار پرداخت/تأیید دستی`,
        paidAt: null,
      });

      await tx.insert(notifications).values({
        tenantId: newTenant.id,
        userId: newOwner.id,
        title: `خوش آمدید به فضای کاری ${newTenant.name}`,
        body: `زیردامنه ${newTenant.slug}.lms.paramistech.ir با پلن ${selectedPlan.nameFa} آماده است. اکنون می‌توانید دوره، کلاس و اساتید خود را تعریف کنید.`,
        category: "system",
        channel: "in_app",
        linkUrl: "/app/courses",
      });

      return { newTenant, newOwner };
    });

    const { rawToken, expiresAt } = await createAuthSession({
      userId: result.newOwner.id,
      activeTenantId: result.newTenant.id,
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") ?? "Browser",
    });

    await writeAuditLog({
      tenantId: result.newTenant.id,
      actorUserId: result.newOwner.id,
      actorName: result.newOwner.fullName,
      scope: "platform",
      action: "tenant.self_registered",
      resourceType: "tenant",
      resourceId: result.newTenant.id,
      details: { slug: result.newTenant.slug, plan: d.planCode },
      ipAddress: ip,
    });

    const res = NextResponse.json(
      {
        ok: true,
        tenant: {
          id: result.newTenant.id,
          slug: result.newTenant.slug,
          name: result.newTenant.name,
        },
        redirectTo: "/app",
      },
      { status: 201 }
    );
    attachSessionCookie(res, rawToken, expiresAt);
    return res;
  } catch (err) {
    console.error("Register tenant error:", err);
    return NextResponse.json({ error: "خطا در ایجاد سازمان جدید" }, { status: 500 });
  }
}
