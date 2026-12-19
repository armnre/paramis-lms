import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { sessionGuests } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";

/** Guests who joined this session through its public link, with their form answers. */
export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("sessions:create");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "شناسه نامعتبر است." }, { status: 400 });
  const rows = await db
    .select({ id: sessionGuests.id, fullName: sessionGuests.fullName, data: sessionGuests.dataJson, joinedAt: sessionGuests.joinedAt })
    .from(sessionGuests)
    .where(and(eq(sessionGuests.sessionId, id), eq(sessionGuests.tenantId, auth.ctx.tenantId)))
    .orderBy(desc(sessionGuests.joinedAt))
    .limit(500);
  return NextResponse.json({ guests: rows });
}
