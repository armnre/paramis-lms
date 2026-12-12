// Shared helpers for HTTP integration tests. Runs against a live server (BASE_URL).
import { execFileSync } from "node:child_process";

export const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";
export const DATABASE_URL =
  process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:5432/app_db";
export const DEMO_PASSWORD = "Paramis123!";

/** Minimal cookie-jar fetch wrapper. Returns { status, json, text, headers }. */
export async function request(path, { method = "GET", body, jar, headers = {}, raw } = {}) {
  const h = { ...headers };
  if (jar?.cookie) h.cookie = jar.cookie;
  let payload;
  if (raw !== undefined) {
    payload = raw;
  } else if (body !== undefined) {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE_URL + path, { method, headers: h, body: payload, redirect: "manual" });
  const setCookie = res.headers.get("set-cookie");
  if (jar && setCookie) {
    const pair = setCookie.split(";")[0];
    if (pair.endsWith("=") || pair.includes("=;")) {
      jar.cookie = undefined; // cleared cookie
    } else {
      jar.cookie = pair;
    }
  }
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers };
}

export async function login(identifier, password = DEMO_PASSWORD) {
  const jar = {};
  const r = await request("/api/v1/auth/login", { method: "POST", body: { identifier, password }, jar });
  return { status: r.status, body: r.json, jar };
}

export function sql(query) {
  return execFileSync("psql", [DATABASE_URL, "-tA", "-c", query], { encoding: "utf8" }).trim();
}

/** Creates an isolated organization through the public self-registration API. */
export async function createOrg(tag) {
  const slug = `test-${tag}-${Date.now().toString(36)}`.slice(0, 30).replace(/-$/, "");
  const jar = {};
  const email = `owner-${slug}@example.test`;
  const r = await request("/api/v1/auth/register-tenant", {
    method: "POST",
    jar,
    body: {
      organizationName: `سازمان آزمایشی ${tag}`,
      slug,
      planCode: "professional",
      billingCycle: "monthly",
      ownerFullName: `مالک ${tag}`,
      ownerEmail: email,
      ownerPassword: "TestPass123",
    },
  });
  if (r.status !== 201) throw new Error(`createOrg failed: ${r.status} ${r.text}`);
  return { slug, tenantId: r.json.tenant.id, jar, email };
}

/** Removes a test organization and its stored files. */
export function destroyOrg(tenantId) {
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) return;
  sql(`DELETE FROM tenants WHERE id = '${tenantId}'`);
  // storage root defaults to ./storage/private (same as the app)
  try {
    execFileSync("rm", ["-rf", `storage/private/tenants/${tenantId}`], { cwd: process.cwd() });
  } catch {
    /* ignore */
  }
}

/** Creates a member through the admin API and returns its credentials (temporary password). */
export async function provisionMember(org, role = "student") {
  const email = `m-${role}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}@example.test`;
  const r = await request("/api/v1/users", {
    method: "POST",
    jar: org.jar,
    body: { fullName: `عضو ${role}`, email, role },
  });
  if (r.status !== 201) throw new Error(`provisionMember failed: ${r.status} ${r.text}`);
  return { email, pw: r.json.temporaryPasswords[email], userId: r.json.created[0].userId };
}
