import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("audit:read");
  if (!auth.ok) return auth.response;

  const rows = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.tenantId, auth.ctx.tenantId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(50);

  return NextResponse.json({ logs: rows });
}
