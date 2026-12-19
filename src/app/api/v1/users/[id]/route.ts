import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { memberships } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";

const patchSchema = z.object({
  role: z
    .enum(["org_admin", "academic_manager", "instructor", "teaching_assistant", "student", "guest"])
    .optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("users:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه عضویت نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات ویرایش نقش نامعتبر است.") }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, id), eq(memberships.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "عضویت مورد نظر در این سازمان یافت نشد." }, { status: 404 });
  }

  if (existing.role === "org_owner") {
    return NextResponse.json({ error: "نقش مالک اصلی سازمان قابل تغییر یا تعلیق نیست." }, { status: 403 });
  }

  const [updated] = await db
    .update(memberships)
    .set({
      role: parsed.data.role ?? existing.role,
      status: parsed.data.status ?? existing.status,
    })
    .where(and(eq(memberships.id, id), eq(memberships.tenantId, auth.ctx.tenantId)))
    .returning();

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "membership.updated",
    resourceType: "membership",
    resourceId: id,
    details: { previousRole: existing.role, nextRole: updated.role, status: updated.status },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, membership: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("users:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه عضویت نامعتبر است." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, id), eq(memberships.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "کاربر در این سازمان یافت نشد." }, { status: 404 });
  }
  if (existing.role === "org_owner") {
    return NextResponse.json({ error: "حذف مالک سازمان مجاز نیست." }, { status: 403 });
  }

  await db
    .delete(memberships)
    .where(and(eq(memberships.id, id), eq(memberships.tenantId, auth.ctx.tenantId)));

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "membership.removed",
    resourceType: "membership",
    resourceId: id,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
