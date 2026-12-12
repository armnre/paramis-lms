import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

/**
 * Private file storage.
 * - Files are stored outside /public under FILE_STORAGE_DIR (default ./storage/private).
 * - Paths are tenant-scoped and generated server-side (client file names are never used on disk).
 * - MIME type is verified by magic bytes, not by the client-supplied Content-Type.
 */

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

interface AllowedType {
  mime: string;
  ext: string;
  magic: (buf: Buffer) => boolean;
}

const startsWith = (buf: Buffer, bytes: number[], offset = 0) =>
  buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

const ALLOWED: AllowedType[] = [
  { mime: "application/pdf", ext: "pdf", magic: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]) }, // %PDF
  { mime: "image/png", ext: "png", magic: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]) },
  { mime: "image/jpeg", ext: "jpg", magic: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  {
    mime: "image/webp",
    ext: "webp",
    magic: (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8),
  },
  {
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ext: "pptx",
    magic: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
  },
  {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
    magic: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
  },
  { mime: "application/zip", ext: "zip", magic: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]) },
];

export type UploadPurpose = "material" | "submission";

export interface ValidationResult {
  ok: true;
  type: AllowedType;
  sizeBytes: number;
}

export function validateUpload(
  buffer: Buffer,
  declaredMime: string | null,
  purpose: UploadPurpose,
  originalName?: string | null
): ValidationResult | { ok: false; error: string } {
  if (buffer.length === 0) {
    return { ok: false, error: "فایل خالی است." };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "حجم فایل بیش از حد مجاز (۲۵ مگابایت) است." };
  }
  const matches = ALLOWED.filter((t) => t.magic(buffer));
  if (matches.length === 0) {
    return { ok: false, error: "نوع فایل مجاز نیست. فرمت‌های مجاز: PDF، تصویر (PNG/JPG/WEBP)، PPTX، DOCX، ZIP." };
  }
  // PPTX, DOCX and ZIP share the same container signature. Resolve the type from the
  // declared MIME type or the extension; if neither identifies it, reject instead of guessing.
  let detected: AllowedType | undefined = matches[0];
  if (matches.length > 1) {
    const ext = originalName?.split(".").pop()?.toLowerCase();
    detected = matches.find((t) => t.mime === declaredMime) ?? matches.find((t) => t.ext === ext);
    if (!detected) {
      return { ok: false, error: "نوع فایل فشرده مشخص نیست. فایل را با پسوند صحیح (pptx، docx یا zip) ارسال کنید." };
    }
  }
  // Declared MIME may be generic (application/octet-stream); reject only clear mismatches
  // between a declared, specific type and the verified content.
  if (declaredMime && declaredMime.startsWith("image/") && !detected.mime.startsWith("image/")) {
    return { ok: false, error: "نوع فایل اعلام‌شده با محتوای فایل مطابقت ندارد." };
  }
  if (purpose === "material" && detected.mime === "application/zip") {
    // ZIP alone is too ambiguous for teaching material; allow only explicit office/PDF/image types.
    return { ok: false, error: "فایل ZIP برای محتوای آموزشی مجاز نیست." };
  }
  return { ok: true, type: detected, sizeBytes: buffer.length };
}

export function storageRoot(): string {
  // turbopackIgnore: the storage root is intentionally outside the bundle and is
  // guarded by the traversal checks in readPrivateFile/deletePrivateFile.
  return process.env.FILE_STORAGE_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "private");
}

/** Sanitised display name only; never used as a filesystem path. */
export function sanitizeDisplayName(name: string): string {
  const base = path.basename(name).replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_").trim();
  return (base || "file").slice(0, 180);
}

export async function writePrivateFile(tenantId: string, buffer: Buffer, ext: string): Promise<string> {
  const dir = path.join(storageRoot(), "tenants", tenantId);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  const relative = path.join("tenants", tenantId, name);
  await fs.writeFile(path.join(storageRoot(), relative), buffer, { mode: 0o600 });
  return relative;
}

export async function readPrivateFile(relativePath: string): Promise<Buffer> {
  // Guard against path traversal: resolved path must stay inside the storage root.
  const root = path.resolve(storageRoot());
  const full = path.resolve(root, relativePath);
  if (!full.startsWith(root + path.sep)) {
    throw new Error("invalid storage path");
  }
  return fs.readFile(full);
}

export async function deletePrivateFile(relativePath: string): Promise<void> {
  const root = path.resolve(storageRoot());
  const full = path.resolve(root, relativePath);
  if (!full.startsWith(root + path.sep)) return;
  await fs.rm(full, { force: true });
}
