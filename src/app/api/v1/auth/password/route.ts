import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { authSessions, users } from "@/db/schema";
import {
  checkRateLimit,
  getClientIp,
  hashPassword,
  requireAuth,
  verifyPassword,
  writeAuditLog,
} from "@/lib/auth";
import { validatePasswordPolicy } from "@/lib/calculations";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1, "رمز عبور فعلی را وارد کنید."),
  newPassword: z.string(),
});

/** POST /api/v1/auth/password — change own password. Revokes all OTHER sessions. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { user, sessionId } = auth.ctx;

  if (!checkRateLimit(`pwchange:${user.id}`, 5, 15 * 60_000)) {
    return NextResponse.json(
      { error: "تعداد تلاش‌ها بیش از حد مجاز است. ۱۵ دقیقه بعد دوباره تلاش کنید." },
      { status: 429 }
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات نامعتبر است.") }, { status: 400 });
  }

  const policyError = validatePasswordPolicy(parsed.data.newPassword);
  if (policyError) return NextResponse.json({ error: policyError }, { status: 400 });

  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!row || !(await verifyPassword(parsed.data.currentPassword, row.passwordHash))) {
    return NextResponse.json({ error: "رمز عبور فعلی نادرست است." }, { status: 400 });
  }
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return NextResponse.json({ error: "رمز عبور جدید باید با رمز فعلی متفاوت باشد." }, { status: 400 });
  }

  const now = new Date();
  const newHash = await hashPassword(parsed.data.newPassword);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash: newHash, updatedAt: now }).where(eq(users.id, user.id));
    // Keep the current session; revoke every other active session.
    await tx
      .update(authSessions)
      .set({ revokedAt: now })
      .where(and(eq(authSessions.userId, user.id), ne(authSessions.id, sessionId), isNull(authSessions.revokedAt)));
  });

  await writeAuditLog({
    tenantId: auth.ctx.activeTenant?.id ?? null,
    actorUserId: user.id,
    actorName: user.fullName,
    scope: auth.ctx.activeTenant ? "tenant" : "platform",
    action: "auth.password_changed",
    resourceType: "user",
    resourceId: user.id,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, message: "رمز عبور تغییر کرد. سایر نشست‌های فعال خاتمه یافتند." });
}
