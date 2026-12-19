import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, users } from "@/db/schema";
import { checkRateLimit, generateOpaqueToken, getClientIp, hashToken } from "@/lib/auth";

const schema = z.object({
  identifier: z.string().trim().min(3),
});

/**
 * Password reset request foundation.
 * Always returns a generic success message to prevent account enumeration.
 * In production, the token must be delivered via email/SMS; here it is only
 * logged server-side (never returned to the client).
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`pwreset:${ip}`, 5, 60_000)) {
    return NextResponse.json(
      { error: "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً بعداً تلاش کنید." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "ایمیل یا شماره موبایل نامعتبر است.") }, { status: 400 });
  }

  const identifier = parsed.data.identifier.toLowerCase();
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, identifier))
    .limit(1);

  if (user) {
    const rawToken = generateOpaqueToken(24);
    await db.insert(passwordResets).values({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });
    // TODO(production): send rawToken via email/SMS provider. Never log secrets in production.
    if (process.env.NODE_ENV !== "production") {
      console.info(`[password-reset] token for user ${user.id}: ${rawToken}`);
    }
  }

  return NextResponse.json({
    ok: true,
    message: "اگر حسابی با این مشخصات وجود داشته باشد، لینک بازیابی رمز عبور ارسال خواهد شد.",
  });
}
