import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { authSessions, passwordResets, users } from "@/db/schema";
import { checkRateLimit, getClientIp, hashPassword, hashToken } from "@/lib/auth";
import { validatePasswordPolicy } from "@/lib/calculations";

const schema = z.object({
  token: z.string().min(10),
  newPassword: z.string().superRefine((v, ctx) => {
    const err = validatePasswordPolicy(v);
    if (err) ctx.addIssue({ code: "custom", message: err });
  }),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`pwreset-confirm:${ip}`, 10, 60_000)) {
    return NextResponse.json({ error: "تعداد درخواست‌ها بیش از حد مجاز است." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: friendlyZodError(parsed.error, "اطلاعات نامعتبر است.") },
      { status: 400 }
    );
  }

  const tokenHash = hashToken(parsed.data.token);
  const now = new Date();

  const [reset] = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, tokenHash),
        isNull(passwordResets.usedAt)
      )
    )
    .limit(1);

  if (!reset || reset.expiresAt <= now) {
    return NextResponse.json(
      { error: "لینک بازیابی نامعتبر یا منقضی شده است. لطفاً درخواست جدید ثبت کنید." },
      { status: 400 }
    );
  }

  const newHash = await hashPassword(parsed.data.newPassword);

  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash: newHash, updatedAt: now }).where(eq(users.id, reset.userId));
    await tx.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.id, reset.id));
    // Revoke all existing sessions after password change.
    await tx.update(authSessions).set({ revokedAt: now }).where(eq(authSessions.userId, reset.userId));
  });

  return NextResponse.json({ ok: true, message: "رمز عبور با موفقیت تغییر کرد. لطفاً دوباره وارد شوید." });
}
