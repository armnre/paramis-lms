import "@/lib/validation";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { authSessions, auditLogs, memberships, plans, tenants, users } from "@/db/schema";
import { hasPermission, isPlatformAdmin, type Permission, type PlatformRole } from "./rbac";

export const SESSION_COOKIE_NAME = "paramis_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/**
 * Generates a random temporary password that satisfies the password policy
 * (letters + digits, >= 8 chars). Returned once to the administrator who created the account.
 */
export function generateTemporaryPassword(): string {
  return `${crypto.randomBytes(9).toString("base64url")}9Aa`;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function getClientIp(req?: NextRequest | Request): string {
  if (!req) return "127.0.0.1";
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

// Lightweight in-memory sliding-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export async function createAuthSession(params: {
  userId: string;
  activeTenantId?: string | null;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ rawToken: string; expiresAt: Date; sessionId: string }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const [created] = await db
    .insert(authSessions)
    .values({
      userId: params.userId,
      tokenHash,
      activeTenantId: params.activeTenantId ?? null,
      ipAddress: params.ipAddress ?? "127.0.0.1",
      userAgent: (params.userAgent ?? "Browser").slice(0, 200),
      expiresAt,
    })
    .returning({ id: authSessions.id });

  return { rawToken, expiresAt, sessionId: created.id };
}

export function isDemoAccountsEnabled(): boolean {
  // Demo quick-login accounts must be explicitly disabled in production.
  // Set ENABLE_DEMO_ACCOUNTS=false in production deployments.
  if (process.env.ENABLE_DEMO_ACCOUNTS === "false") return false;
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_ACCOUNTS !== "true") {
    return false;
  }
  return true;
}

export function attachSessionCookie(
  res: NextResponse,
  rawToken: string,
  expiresAt: Date,
  req?: NextRequest | Request
): void {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isSecure =
    process.env.COOKIE_SECURE === "true" ||
    forwardedProto === "https" ||
    (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false");
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: isSecure,
  });
}

/**
 * Establishes the PostgreSQL RLS tenant context for the current request.
 * Uses session-level SET (is_local=false) so subsequent pooled queries in the
 * same request observe the context; transaction-local SET LOCAL is used inside
 * explicit transactions (see session start/join/enter/leave/end routes).
 * NOTE: For strict production isolation, connect with a restricted
 * non-superuser role so RLS cannot be bypassed, and prefer SET LOCAL.
 */
export async function setTenantRlsContext(tenantId: string | null): Promise<void> {
  try {
    if (tenantId) {
      await db.execute(sql`SELECT set_config('app.current_tenant_id', ${tenantId}, false)`);
    } else {
      await db.execute(sql`SELECT set_config('app.current_tenant_id', '', false)`);
    }
  } catch {
    // RLS context is defense-in-depth; Backend tenant scoping remains authoritative.
  }
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export interface AuthUserSummary {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  bio: string;
  education: string;
  platformRole: string;
}

export interface TenantMembershipSummary {
  membershipId: string;
  tenantId: string;
  slug: string;
  name: string;
  brandColor: string;
  logoUrl: string | null;
  status: string;
  role: string;
  customPermissions: string[];
  planCode: string;
  planNameFa: string;
}

export interface AuthContext {
  sessionId: string;
  user: AuthUserSummary;
  memberships: TenantMembershipSummary[];
  activeTenant: (typeof tenants.$inferSelect & { plan: typeof plans.$inferSelect }) | null;
  activeMembership: TenantMembershipSummary | null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const [sessionRow] = await db
    .select({
      sessionId: authSessions.id,
      activeTenantId: authSessions.activeTenantId,
      userId: users.id,
      email: users.email,
      phone: users.phone,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      education: users.education,
      platformRole: users.platformRole,
      isActive: users.isActive,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(
      and(
        eq(authSessions.tokenHash, tokenHash),
        isNull(authSessions.revokedAt),
        gt(authSessions.expiresAt, now)
      )
    )
    .limit(1);

  if (!sessionRow || !sessionRow.isActive) return null;

  const memberRows = await db
    .select({
      membershipId: memberships.id,
      tenantId: tenants.id,
      slug: tenants.slug,
      name: tenants.name,
      brandColor: tenants.brandColor,
      logoUrl: tenants.logoUrl,
      status: tenants.status,
      role: memberships.role,
      customPermissions: memberships.customPermissions,
      membershipStatus: memberships.status,
      planCode: plans.code,
      planNameFa: plans.nameFa,
    })
    .from(memberships)
    .innerJoin(tenants, eq(memberships.tenantId, tenants.id))
    .innerJoin(plans, eq(tenants.planId, plans.id))
    .where(
      and(
        eq(memberships.userId, sessionRow.userId),
        eq(memberships.status, "active"),
        isNull(tenants.deletedAt)
      )
    );

  const activeMemberships: TenantMembershipSummary[] = memberRows.map((r) => ({
    membershipId: r.membershipId,
    tenantId: r.tenantId,
    slug: r.slug,
    name: r.name,
    brandColor: r.brandColor,
    logoUrl: r.logoUrl,
    status: r.status,
    role: r.role,
    customPermissions: r.customPermissions ?? [],
    planCode: r.planCode,
    planNameFa: r.planNameFa,
  }));

  let selectedMembership: TenantMembershipSummary | null =
    activeMemberships.find((m) => m.tenantId === sessionRow.activeTenantId) ??
    activeMemberships[0] ??
    null;

  let activeTenant: (typeof tenants.$inferSelect & { plan: typeof plans.$inferSelect }) | null = null;
  if (selectedMembership) {
    const [tRow] = await db
      .select({
        tenant: tenants,
        plan: plans,
      })
      .from(tenants)
      .innerJoin(plans, eq(tenants.planId, plans.id))
      .where(and(eq(tenants.id, selectedMembership.tenantId), isNull(tenants.deletedAt)))
      .limit(1);

    if (tRow) {
      activeTenant = { ...tRow.tenant, plan: tRow.plan };
    } else {
      selectedMembership = null;
    }
  }

  return {
    sessionId: sessionRow.sessionId,
    user: {
      id: sessionRow.userId,
      email: sessionRow.email,
      phone: sessionRow.phone,
      fullName: sessionRow.fullName,
      avatarUrl: sessionRow.avatarUrl,
      bio: sessionRow.bio,
      education: sessionRow.education,
      platformRole: sessionRow.platformRole,
    },
    memberships: activeMemberships,
    activeTenant,
    activeMembership: selectedMembership,
  };
}

export async function requireAuth(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "برای دسترسی به این بخش ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, ctx };
}

export interface TenantAuthContext extends AuthContext {
  tenantId: string;
  activeTenant: typeof tenants.$inferSelect & { plan: typeof plans.$inferSelect };
  activeMembership: TenantMembershipSummary;
}

export async function requireTenantAuth(permission?: Permission): Promise<
  { ok: true; ctx: TenantAuthContext } | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "نشست کاربری شما معتبر نیست. لطفاً دوباره وارد شوید." },
        { status: 401 }
      ),
    };
  }

  if (!ctx.activeTenant || !ctx.activeMembership) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "عضویت فعالی در هیچ سازمانی برای حساب شما یافت نشد." },
        { status: 403 }
      ),
    };
  }

  if (ctx.activeTenant.status === "suspended") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "این سازمان در حال حاضر معلق است. لطفاً با پشتیبانی پلتفرم تماس بگیرید." },
        { status: 403 }
      ),
    };
  }

  if (
    permission &&
    !hasPermission(
      ctx.activeMembership.role,
      permission,
      ctx.activeMembership.customPermissions
    )
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "شما مجوز لازم برای انجام این عملیات در سازمان جاری را ندارید." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      ...ctx,
      tenantId: ctx.activeTenant.id,
      activeTenant: ctx.activeTenant,
      activeMembership: ctx.activeMembership,
    },
  };
}

export async function requirePlatformAuth(
  allowedRoles: PlatformRole[] = ["super_admin", "platform_support", "billing_admin"]
): Promise<{ ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 }),
    };
  }
  if (
    !isPlatformAdmin(ctx.user.platformRole) ||
    !allowedRoles.includes(ctx.user.platformRole as PlatformRole)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "دسترسی غیرمجاز: این بخش مخصوص مدیران سطح پلتفرم است." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, ctx };
}

export async function writeAuditLog(params: {
  tenantId?: string | null;
  actorUserId?: string | null;
  actorName: string;
  scope: "platform" | "tenant";
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      tenantId: params.tenantId ?? null,
      actorUserId: params.actorUserId ?? null,
      actorName: params.actorName,
      scope: params.scope,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      detailsJson: params.details ?? {},
      ipAddress: params.ipAddress ?? "127.0.0.1",
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}
