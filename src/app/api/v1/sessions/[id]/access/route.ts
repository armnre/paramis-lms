import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classSessions } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { generatePublicCode, guestFieldsSchema } from "@/lib/guest-access";

const schema = z.object({
  accessMode: z.enum(["enrolled", "guest", "both"]),
  guestFields: guestFieldsSchema,
  guestPasscode: z.string().trim().max(32).optional(), // undefined = keep current
  regenerateLink: z.boolean().optional().default(false),
});

/** Change who may enter a session: enrolled users only, guests with a link, or both. */
export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("sessions:create");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: friendlyZodError(parsed.error, "تنظیمات دسترسی نامعتبر است.") }, { status: 400 });
  const d = parsed.data;

  const [session] = await db
    .select({ id: classSessions.id, publicCode: classSessions.publicCode })
    .from(classSessions)
    .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
    .limit(1);
  if (!session) return NextResponse.json({ error: "جلسه یافت نشد." }, { status: 404 });

  const needsCode = d.accessMode !== "enrolled";
  const publicCode = needsCode ? (d.regenerateLink || !session.publicCode ? generatePublicCode() : session.publicCode) : session.publicCode;

  const [updated] = await db
    .update(classSessions)
    .set({
      accessMode: d.accessMode,
      guestFields: d.guestFields,
      ...(d.guestPasscode !== undefined ? { guestPasscode: d.guestPasscode || null } : {}),
      publicCode,
    })
    .where(eq(classSessions.id, id))
    .returning({ accessMode: classSessions.accessMode, publicCode: classSessions.publicCode });

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "session.access_updated",
    resourceType: "class_session",
    resourceId: id,
    details: { accessMode: d.accessMode, fields: d.guestFields.length },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, ...updated });
}
