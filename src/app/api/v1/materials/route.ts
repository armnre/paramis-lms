import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { courses, files, materials, tenants, users } from "@/db/schema";
import { getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { checkCanAddStorage } from "@/lib/entitlements";
import { hasPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("materials:read");
  if (!auth.ok) return auth.response;

  const rows = await db
    .select({
      id: materials.id,
      courseId: materials.courseId,
      courseTitle: courses.title,
      courseCode: courses.code,
      title: materials.title,
      description: materials.description,
      category: materials.category,
      moduleOrder: materials.moduleOrder,
      fileSizeMb: materials.fileSizeMb,
      storageKey: materials.storageKey,
      externalUrl: materials.externalUrl,
      contentBody: materials.contentBody,
      allowDownload: materials.allowDownload,
      isPublished: materials.isPublished,
      uploaderName: users.fullName,
      createdAt: materials.createdAt,
    })
    .from(materials)
    .innerJoin(courses, eq(materials.courseId, courses.id))
    .leftJoin(users, eq(materials.uploadedBy, users.id))
    .where(
      hasPermission(auth.ctx.activeMembership.role, "materials:manage", auth.ctx.activeMembership.customPermissions)
        ? eq(materials.tenantId, auth.ctx.tenantId)
        : and(eq(materials.tenantId, auth.ctx.tenantId), eq(materials.isPublished, true))
    )
    .orderBy(asc(materials.moduleOrder), desc(materials.createdAt));

  // Internal storage keys are never exposed; clients receive only the file id.
  return NextResponse.json({
    materials: rows.map(({ storageKey, ...rest }) => ({
      ...rest,
      fileId: storageKey.startsWith("file:") ? storageKey.slice(5) : null,
    })),
  });
}

const createMaterialSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(400).optional().default(""),
  category: z.enum(["pdf", "slides", "video", "audio", "image", "link", "article"]).default("pdf"),
  moduleOrder: z.number().int().min(1).max(50).default(1),
  fileSizeMb: z.number().min(0).max(2048).default(5),
  externalUrl: z
    .string()
    .trim()
    .max(400)
    .optional()
    .nullable()
    .refine((v) => !v || /^https?:\/\//i.test(v), "لینک منبع باید با http:// یا https:// شروع شود."),
  contentBody: z.string().trim().max(4000).optional().default(""),
  allowDownload: z.boolean().default(true),
  fileId: z.string().uuid().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("materials:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات محتوای آموزشی نامعتبر است.") }, { status: 400 });
  }

  const d = parsed.data;
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(eq(courses.id, d.courseId), eq(courses.tenantId, auth.ctx.tenantId)))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "دوره انتخاب‌شده در سازمان شما یافت نشد." }, { status: 404 });
  }

  // A material either references a validated uploaded file (storage already charged at upload)
  // or is a link/article with no binary content (no storage charged).
  let storageKey = "";
  let fileSizeMb = d.fileSizeMb;
  let sizeRounded = 0;
  if (d.fileId) {
    const [stored] = await db
      .select()
      .from(files)
      .where(
        and(
          eq(files.id, d.fileId),
          eq(files.tenantId, auth.ctx.tenantId),
          eq(files.purpose, "material"),
          isNull(files.deletedAt)
        )
      )
      .limit(1);
    if (!stored) {
      return NextResponse.json({ error: "فایل انتخاب‌شده یافت نشد." }, { status: 404 });
    }
    storageKey = `file:${stored.id}`;
    fileSizeMb = Math.round((stored.sizeBytes / (1024 * 1024)) * 100) / 100;
  } else {
    sizeRounded = Math.ceil(d.fileSizeMb);
    const storageCheck = await checkCanAddStorage(auth.ctx.tenantId, sizeRounded);
    if (!storageCheck.ok) {
      return NextResponse.json({ error: storageCheck.error }, { status: 409 });
    }
  }

  const [created] = await db
    .insert(materials)
    .values({
      tenantId: auth.ctx.tenantId,
      courseId: d.courseId,
      uploadedBy: auth.ctx.user.id,
      title: d.title,
      description: d.description,
      category: d.category,
      moduleOrder: d.moduleOrder,
      fileSizeMb,
      storageKey,
      externalUrl: d.externalUrl || null,
      contentBody: d.contentBody,
      allowDownload: d.allowDownload,
      isPublished: true,
    })
    .returning();

  if (sizeRounded > 0) {
    await db
      .update(tenants)
      .set({ storageUsedMb: sql`${tenants.storageUsedMb} + ${sizeRounded}` })
      .where(eq(tenants.id, auth.ctx.tenantId));
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "material.published",
    resourceType: "material",
    resourceId: created.id,
    details: { title: created.title, category: created.category, sizeMb: created.fileSizeMb },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, material: created }, { status: 201 });
}
