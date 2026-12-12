import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { files, materials, tenants } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { deletePrivateFile, readPrivateFile } from "@/lib/files";
import { hasPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/**
 * Resolves a file the caller is allowed to access. Returns null for any file that
 * is missing, deleted, owned by another tenant, or not permitted — all of which
 * produce the same 404 to prevent existence probing (IDOR-resistant).
 */
async function resolveAccessibleFile(fileId: string, tenantId: string, userId: string, role: string, custom: string[]) {
  const [file] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.tenantId, tenantId), isNull(files.deletedAt)))
    .limit(1);
  if (!file) return null;

  if (file.purpose === "material") {
    if (!hasPermission(role, "materials:read", custom)) return null;
    // Students may only access materials that are published.
    const [mat] = await db
      .select({ id: materials.id, isPublished: materials.isPublished })
      .from(materials)
      .where(and(eq(materials.tenantId, tenantId), eq(materials.storageKey, `file:${file.id}`)))
      .limit(1);
    if (mat && !mat.isPublished && !hasPermission(role, "materials:manage", custom)) return null;
    return file;
  }

  // submission attachments: owner or grader only
  if (file.uploadedBy === userId) return file;
  if (hasPermission(role, "assessments:grade", custom)) return file;
  return null;
}

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });

  const { tenantId, user, activeMembership } = auth.ctx;
  const file = await resolveAccessibleFile(
    id,
    tenantId,
    user.id,
    activeMembership.role,
    activeMembership.customPermissions
  );
  if (!file) return NextResponse.json({ error: "فایل یافت نشد یا دسترسی به آن ندارید." }, { status: 404 });

  let buffer: Buffer;
  try {
    buffer = await readPrivateFile(file.storagePath);
  } catch {
    return NextResponse.json({ error: "فایل در حال حاضر در دسترس نیست." }, { status: 503 });
  }

  const asciiName = file.originalName.replace(/[^\x20-\x7e]/g, "_");
  const encoded = encodeURIComponent(file.originalName);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encoded}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });

  const { tenantId, user, activeMembership } = auth.ctx;
  const canManage = hasPermission(activeMembership.role, "materials:manage", activeMembership.customPermissions);
  const [file] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, id), eq(files.tenantId, tenantId), isNull(files.deletedAt)))
    .limit(1);
  if (!file) return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
  if (file.uploadedBy !== user.id && !canManage) {
    return NextResponse.json({ error: "شما مجوز حذف این فایل را ندارید." }, { status: 403 });
  }

  await db.update(files).set({ deletedAt: new Date() }).where(eq(files.id, id));
  await deletePrivateFile(file.storagePath);
  const sizeMb = Math.max(1, Math.ceil(file.sizeBytes / (1024 * 1024)));
  await db
    .update(tenants)
    .set({ storageUsedMb: sql`GREATEST(${tenants.storageUsedMb} - ${sizeMb}, 0)` })
    .where(eq(tenants.id, tenantId));

  await writeAuditLog({
    tenantId,
    actorUserId: user.id,
    actorName: user.fullName,
    scope: "tenant",
    action: "file.deleted",
    resourceType: "file",
    resourceId: id,
    ipAddress: getClientIp(req),
  });
  return NextResponse.json({ ok: true });
}
