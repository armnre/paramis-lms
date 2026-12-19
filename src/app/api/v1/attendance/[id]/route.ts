import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendanceRecords } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["present", "late", "absent", "excused"]),
  absenceReason: z.string().trim().max(300).optional().default(""),
  attendancePercent: z.number().int().min(0).max(100).optional(),
  totalMinutes: z.number().int().min(0).max(400).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantAuth("attendance:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه حضور و غیاب نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات اصلاح حضور نامعتبر است.") }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(attendanceRecords)
    .where(and(eq(attendanceRecords.id, id), eq(attendanceRecords.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "رکورد حضور و غیاب یافت نشد." }, { status: 404 });
  }

  const [updated] = await db
    .update(attendanceRecords)
    .set({
      status: parsed.data.status,
      absenceReason: parsed.data.absenceReason,
      attendancePercent: parsed.data.attendancePercent ?? existing.attendancePercent,
      totalMinutes: parsed.data.totalMinutes ?? existing.totalMinutes,
      adjustedBy: auth.ctx.user.id,
      updatedAt: new Date(),
    })
    .where(and(eq(attendanceRecords.id, id), eq(attendanceRecords.tenantId, auth.ctx.tenantId)))
    .returning();

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "attendance.adjusted",
    resourceType: "attendance_record",
    resourceId: id,
    details: { from: existing.status, to: updated.status, reason: updated.absenceReason },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, record: updated });
}
