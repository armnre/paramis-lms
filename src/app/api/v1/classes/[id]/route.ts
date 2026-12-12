import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { classes } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("classes:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه کلاس نامعتبر است." }, { status: 400 });
  }

  const [cls] = await db
    .select()
    .from(classes)
    .where(and(eq(classes.id, id), eq(classes.tenantId, auth.ctx.tenantId), isNull(classes.deletedAt)))
    .limit(1);

  if (!cls) {
    return NextResponse.json({ error: "کلاس در این سازمان یافت نشد." }, { status: 404 });
  }

  return NextResponse.json({ class: cls });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("classes:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه کلاس نامعتبر است." }, { status: 400 });
  }

  const [deleted] = await db
    .update(classes)
    .set({ deletedAt: new Date(), status: "archived" })
    .where(and(eq(classes.id, id), eq(classes.tenantId, auth.ctx.tenantId), isNull(classes.deletedAt)))
    .returning({ id: classes.id, title: classes.title });

  if (!deleted) {
    return NextResponse.json({ error: "کلاس یافت نشد." }, { status: 404 });
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "class.soft_deleted",
    resourceType: "class",
    resourceId: id,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
