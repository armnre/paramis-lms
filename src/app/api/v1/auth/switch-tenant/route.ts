import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authSessions } from "@/db/schema";
import { getClientIp, requireAuth, writeAuditLog } from "@/lib/auth";

const schema = z.object({
  tenantId: z.string().uuid("شناسه سازمان نامعتبر است."),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "شناسه سازمان نامعتبر است.") }, { status: 400 });
  }

  const target = auth.ctx.memberships.find((m) => m.tenantId === parsed.data.tenantId);
  if (!target) {
    return NextResponse.json(
      { error: "شما عضویت معتبری در سازمان انتخاب‌شده ندارید." },
      { status: 403 }
    );
  }

  if (target.status === "suspended") {
    return NextResponse.json(
      { error: "سازمان انتخاب‌شده در حال حاضر معلق است." },
      { status: 403 }
    );
  }

  await db
    .update(authSessions)
    .set({ activeTenantId: target.tenantId })
    .where(eq(authSessions.id, auth.ctx.sessionId));

  await writeAuditLog({
    tenantId: target.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "auth.tenant_switched",
    resourceType: "tenant",
    resourceId: target.tenantId,
    details: { slug: target.slug, role: target.role },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, activeTenant: target });
}
