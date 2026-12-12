import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { MAX_UPLOAD_BYTES, sanitizeDisplayName, validateUpload } from "../../src/lib/files";

describe("upload validation (magic bytes, not client MIME)", () => {
  test("accepts a real PDF", () => {
    const r = validateUpload(Buffer.from("%PDF-1.4 body"), "application/pdf", "submission");
    assert.equal(r.ok, true);
  });

  test("rejects text content declared as PDF", () => {
    const r = validateUpload(Buffer.from("<html>not a pdf</html>"), "application/pdf", "submission");
    assert.equal(r.ok, false);
  });

  test("accepts PNG and rejects an image-declared file with a PDF body", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(validateUpload(png, "image/png", "submission").ok, true);
    const mismatch = validateUpload(Buffer.from("%PDF-1.4"), "image/png", "submission");
    assert.equal(mismatch.ok, false);
  });

  test("rejects empty files and files above the limit", () => {
    assert.equal(validateUpload(Buffer.alloc(0), "application/pdf", "material").ok, false);
    const huge = Buffer.alloc(MAX_UPLOAD_BYTES + 1);
    huge.write("%PDF", 0);
    assert.equal(validateUpload(huge, "application/pdf", "material").ok, false);
  });

  test("ZIP is not accepted as course material", () => {
    const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    assert.equal(validateUpload(zip, "application/zip", "material").ok, false);
    assert.equal(validateUpload(zip, "application/zip", "submission").ok, true);
  });

  test("executables and scripts are rejected", () => {
    const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00]); // MZ header
    assert.equal(validateUpload(exe, "application/octet-stream", "submission").ok, false);
  });
});

describe("display name sanitisation", () => {
  test("strips path components and control characters", () => {
    assert.equal(sanitizeDisplayName("../../etc/passwd"), "passwd");
    assert.ok(!sanitizeDisplayName("a\u0001b<c>.pdf").includes("<"));
  });
  test("empty names fall back to a safe default", () => {
    assert.equal(sanitizeDisplayName(""), "file");
  });
});
