import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { memberships, tenants, users } from "@/db/schema";
import {
  attachSessionCookie,
  checkRateLimit,
  createAuthSession,
  getClientIp,
  verifyPassword,
  writeAuditLog,
} from "@/lib/auth";
import { isPlatformAdmin } from "@/lib/rbac";
import { DEMO_EMAILS } from "@/lib/demo-accounts";
import { isDemoAccountsEnabled } from "@/lib/auth";

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "ایمیل یا شماره موبایل الزامی است."),
  password: z.string().min(4, "رمز عبور الزامی است."),
  tenantSlug: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`login:${ip}`, 30, 60_000)) {
    return NextResponse.json(
      { error: "تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً یک دقیقه دیگر امتحان کنید." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: friendlyZodError(parsed.error, "اطلاعات ورودی نامعتبر است.") },
        { status: 400 }
      );
    }

    const { identifier, password, tenantSlug } = parsed.data;
    const normalized = identifier.toLowerCase();

    // Per-account throttle: stops password guessing spread across many IPs.
    if (!checkRateLimit(`login-account:${normalized}`, 8, 15 * 60_000)) {
      return NextResponse.json(
        { error: "به دلیل تلاش‌های ناموفق متعدد، ورود به این حساب ۱۵ دقیقه محدود شد." },
        { status: 429 }
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.phone, identifier)))
      .limit(1);

    // Seeded demo accounts are refused when demo mode is disabled (production default).
    const isDemo = DEMO_EMAILS.includes(normalized);
    if (isDemo && !isDemoAccountsEnabled()) {
      return NextResponse.json({ error: "ایمیل/موبایل یا رمز عبور نادرست است." }, { status: 401 });
    }

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "ایمیل/موبایل یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "ایمیل/موبایل یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    const userMemberships = await db
      .select({
        tenantId: tenants.id,
        slug: tenants.slug,
        name: tenants.name,
        status: tenants.status,
        role: memberships.role,
      })
      .from(memberships)
      .innerJoin(tenants, eq(memberships.tenantId, tenants.id))
      .where(
        and(
          eq(memberships.userId, user.id),
          eq(memberships.status, "active"),
          isNull(tenants.deletedAt)
        )
      );

    let activeTenantId: string | null = null;
    if (tenantSlug) {
      const match = userMemberships.find((m) => m.slug === tenantSlug.toLowerCase());
      if (match) activeTenantId = match.tenantId;
    }
    if (!activeTenantId && userMemberships.length > 0) {
      const firstActive = userMemberships.find((m) => m.status !== "suspended") ?? userMemberships[0];
      activeTenantId = firstActive.tenantId;
    }

    const { rawToken, expiresAt } = await createAuthSession({
      userId: user.id,
      activeTenantId,
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") ?? "Browser",
    });

    await writeAuditLog({
      tenantId: activeTenantId,
      actorUserId: user.id,
      actorName: user.fullName,
      scope: isPlatformAdmin(user.platformRole) && !activeTenantId ? "platform" : "tenant",
      action: "auth.login",
      resourceType: "auth_session",
      details: { platformRole: user.platformRole, tenantCount: userMemberships.length },
      ipAddress: ip,
    });

    const redirectTo =
      isPlatformAdmin(user.platformRole) && userMemberships.length === 0 ? "/platform" : "/app";

    const res = NextResponse.json({
      ok: true,
      redirectTo,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        platformRole: user.platformRole,
      },
      memberships: userMemberships,
    });
    attachSessionCookie(res, rawToken, expiresAt);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "خطا در فرآیند ورود به سامانه" }, { status: 500 });
  }
}
