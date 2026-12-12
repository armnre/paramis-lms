import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { files, materials, tenants } from "@/db/schema";
import { getClientIp, isValidUuid, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { deletePrivateFile } from "@/lib/files";

export const dynamic = "force-dynamic";

/** DELETE removes the material and its stored file (if any), releasing storage quota. */
export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireTenantAuth("materials:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه محتوا نامعتبر است." }, { status: 400 });
  }

  const tenantId = auth.ctx.tenantId;
  const [material] = await db
    .select({ id: materials.id, title: materials.title, storageKey: materials.storageKey })
    .from(materials)
    .where(and(eq(materials.id, id), eq(materials.tenantId, tenantId)))
    .limit(1);
  if (!material) {
    return NextResponse.json({ error: "محتوا یافت نشد." }, { status: 404 });
  }

  await db.delete(materials).where(and(eq(materials.id, id), eq(materials.tenantId, tenantId)));

  if (material.storageKey.startsWith("file:")) {
    const fileId = material.storageKey.slice(5);
    const [file] = await db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.tenantId, tenantId), isNull(files.deletedAt)))
      .limit(1);
    if (file) {
      await db.update(files).set({ deletedAt: new Date() }).where(eq(files.id, file.id));
      await deletePrivateFile(file.storagePath);
      const sizeMb = Math.max(1, Math.ceil(file.sizeBytes / (1024 * 1024)));
      await db
        .update(tenants)
        .set({ storageUsedMb: sql`GREATEST(${tenants.storageUsedMb} - ${sizeMb}, 0)` })
        .where(eq(tenants.id, tenantId));
    }
  }

  await writeAuditLog({
    tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: "material.deleted",
    resourceType: "material",
    resourceId: id,
    details: { title: material.title },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
