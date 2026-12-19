import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(25).optional().nullable(),
  bio: z.string().trim().max(400).optional(),
  education: z.string().trim().max(200).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات پروفایل نامعتبر است.") }, { status: 400 });
  }

  const [updated] = await db
    .update(users)
    .set({
      fullName: parsed.data.fullName,
      phone: parsed.data.phone ?? null,
      bio: parsed.data.bio ?? "",
      education: parsed.data.education ?? "",
      updatedAt: new Date(),
    })
    .where(eq(users.id, auth.ctx.user.id))
    .returning({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      bio: users.bio,
      education: users.education,
    });

  return NextResponse.json({ ok: true, user: updated });
}
