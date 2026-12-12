import { NextRequest, NextResponse } from "next/server";
import { sql, eq } from "drizzle-orm";
import { db } from "@/db";
import { files, tenants } from "@/db/schema";
import { checkRateLimit, getClientIp, requireTenantAuth, writeAuditLog } from "@/lib/auth";
import { checkCanAddStorage } from "@/lib/entitlements";
import {
  MAX_UPLOAD_BYTES,
  sanitizeDisplayName,
  validateUpload,
  writePrivateFile,
  type UploadPurpose,
} from "@/lib/files";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/files (multipart/form-data: file, purpose=material|submission)
 * Validates size and magic-byte type, stores privately, records tenant ownership.
 */
export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth();
  if (!auth.ok) return auth.response;

  const { tenantId, activeMembership, user } = auth.ctx;

  if (!checkRateLimit(`upload:${user.id}`, 30, 60_000)) {
    return NextResponse.json({ error: "تعداد آپلود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید." }, { status: 429 });
  }

  // Reject oversized bodies before buffering (multipart overhead allowance: 512 KB)
  const declaredBytes = Number(req.headers.get("content-length") ?? 0);
  if (declaredBytes > MAX_UPLOAD_BYTES + 512 * 1024) {
    return NextResponse.json({ error: "حجم فایل بیش از حد مجاز (۲۵ مگابایت) است." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "درخواست آپلود نامعتبر است." }, { status: 400 });
  }

  const purpose = String(form.get("purpose") ?? "") as UploadPurpose;
  const file = form.get("file");

  if (purpose !== "material" && purpose !== "submission") {
    return NextResponse.json({ error: "نوع استفاده از فایل نامعتبر است." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایلی برای آپلود انتخاب نشده است." }, { status: 400 });
  }

  // Authorization per purpose (server-enforced)
  if (purpose === "material") {
    if (!auth.ctx.activeMembership) {
      return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
    }
    const { hasPermission } = await import("@/lib/rbac");
    if (!hasPermission(activeMembership.role, "materials:manage", activeMembership.customPermissions)) {
      return NextResponse.json({ error: "شما مجوز بارگذاری محتوای آموزشی ندارید." }, { status: 403 });
    }
  }

  // Early size guard before buffering the whole body
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "حجم فایل بیش از حد مجاز (۲۵ مگابایت) است." }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUpload(buffer, file.type || null, purpose, file.name);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 415 });
  }

  const sizeMb = Math.max(1, Math.ceil(buffer.length / (1024 * 1024)));
  const quota = await checkCanAddStorage(tenantId, sizeMb);
  if (!quota.ok) {
    return NextResponse.json({ error: quota.error }, { status: 409 });
  }

  let storagePath: string;
  try {
    storagePath = await writePrivateFile(tenantId, buffer, validation.type.ext);
  } catch {
    return NextResponse.json({ error: "ذخیره فایل با خطا مواجه شد. لطفاً دوباره تلاش کنید." }, { status: 500 });
  }

  const [created] = await db
    .insert(files)
    .values({
      tenantId,
      uploadedBy: user.id,
      purpose,
      originalName: sanitizeDisplayName(file.name),
      mimeType: validation.type.mime,
      sizeBytes: buffer.length,
      storagePath,
    })
    .returning({
      id: files.id,
      originalName: files.originalName,
      mimeType: files.mimeType,
      sizeBytes: files.sizeBytes,
      purpose: files.purpose,
      createdAt: files.createdAt,
    });

  await db
    .update(tenants)
    .set({ storageUsedMb: sql`${tenants.storageUsedMb} + ${sizeMb}` })
    .where(eq(tenants.id, tenantId));

  await writeAuditLog({
    tenantId,
    actorUserId: user.id,
    actorName: user.fullName,
    scope: "tenant",
    action: "file.uploaded",
    resourceType: "file",
    resourceId: created.id,
    details: { purpose, mimeType: created.mimeType, sizeBytes: created.sizeBytes },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, file: created }, { status: 201 });
}
