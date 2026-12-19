import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("courses:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه دوره نامعتبر است." }, { status: 400 });
  }

  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, id), eq(courses.tenantId, auth.ctx.tenantId), isNull(courses.deletedAt)))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "دوره مورد نظر در سازمان شما یافت نشد." }, { status: 404 });
  }

  return NextResponse.json({ course });
}

const patchSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  progressPercent: z.number().min(0).max(100).optional(),
  prerequisites: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("courses:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه دوره نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "مقادیر ویرایش دوره نامعتبر است.") }, { status: 400 });
  }

  const [updated] = await db
    .update(courses)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(courses.id, id), eq(courses.tenantId, auth.ctx.tenantId), isNull(courses.deletedAt)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "course.updated",
    resourceType: "course",
    resourceId: id,
    details: parsed.data as Record<string, unknown>,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, course: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("courses:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه دوره نامعتبر است." }, { status: 400 });
  }

  // Soft delete per PRD requirement
  const [deleted] = await db
    .update(courses)
    .set({ deletedAt: new Date(), status: "archived" })
    .where(and(eq(courses.id, id), eq(courses.tenantId, auth.ctx.tenantId), isNull(courses.deletedAt)))
    .returning({ id: courses.id, title: courses.title });

  if (!deleted) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "course.soft_deleted",
    resourceType: "course",
    resourceId: id,
    details: { title: deleted.title },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
