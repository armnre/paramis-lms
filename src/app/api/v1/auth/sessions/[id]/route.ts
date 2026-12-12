import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { authSessions } from "@/db/schema";
import { isValidUuid, requireAuth } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه نشست نامعتبر است." }, { status: 400 });
  }

  const [updated] = await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(authSessions.id, id), eq(authSessions.userId, auth.ctx.user.id)))
    .returning({ id: authSessions.id });

  if (!updated) {
    return NextResponse.json({ error: "نشست مورد نظر یافت نشد." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
