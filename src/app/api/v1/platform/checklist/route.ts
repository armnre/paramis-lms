import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { readinessChecklist } from "@/db/schema";
import { isValidUuid, requirePlatformAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePlatformAuth();
  if (!auth.ok) return auth.response;

  const items = await db.select().from(readinessChecklist).orderBy(asc(readinessChecklist.sortOrder));
  return NextResponse.json({ items });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  isCompleted: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requirePlatformAuth(["super_admin", "platform_support"]);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success || !isValidUuid(parsed.data.id)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }

  const [updated] = await db
    .update(readinessChecklist)
    .set({ isCompleted: parsed.data.isCompleted, updatedAt: new Date() })
    .where(eq(readinessChecklist.id, parsed.data.id))
    .returning();

  if (!updated) return NextResponse.json({ error: "آیتم چک‌لیست یافت نشد." }, { status: 404 });
  return NextResponse.json({ ok: true, item: updated });
}
