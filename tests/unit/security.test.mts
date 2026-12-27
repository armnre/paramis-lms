import { test } from "node:test";
import assert from "node:assert/strict";

process.env.BBB_SERVER_URL = "https://bbb.example.com/bigbluebutton";
const { default: config } = await import("../../next.config.ts");

test("every page sends the security headers", async () => {
  const rules = await config.headers!();
  const keys = rules[0].headers.map((h: { key: string }) => h.key);
  for (const k of ["Content-Security-Policy", "Strict-Transport-Security", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"]) {
    assert.ok(keys.includes(k), `missing ${k}`);
  }
  assert.equal(config.poweredByHeader, false);
});

test("only the BBB server may be framed and use camera/mic", async () => {
  const rules = await config.headers!();
  const csp = rules[0].headers.find((h: { key: string }) => h.key === "Content-Security-Policy").value;
  assert.match(csp, /frame-src 'self' https:\/\/bbb\.example\.com/);
  assert.match(csp, /object-src 'none'/);
  const pp = rules[0].headers.find((h: { key: string }) => h.key === "Permissions-Policy").value;
  for (const feature of ["camera", "microphone", "display-capture", "clipboard-write"]) {
    assert.ok(pp.includes(`${feature}=`), `Permissions-Policy missing ${feature}`);
  }
  assert.match(pp, /camera=\(self "https:\/\/bbb\.example\.com"\)/);
  assert.match(pp, /microphone=\(self "https:\/\/bbb\.example\.com"\)/);
  assert.match(pp, /display-capture=\(self "https:\/\/bbb\.example\.com"\)/);
  assert.match(pp, /clipboard-write=\(self "https:\/\/bbb\.example\.com"\)/);
});
