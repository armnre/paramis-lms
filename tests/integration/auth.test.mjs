import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { request, login, createOrg, destroyOrg, sql, provisionMember, DEMO_PASSWORD } from "./helpers.mjs";

describe("authentication", () => {
  let shared;
  let stu;
  before(async () => {
    shared = await createOrg("authsh");
    stu = await provisionMember(shared, "student");
  });
  after(() => {
    if (shared) destroyOrg(shared.tenantId);
  });

  test("valid login returns role-based redirect and an HttpOnly, SameSite=Lax cookie", async () => {
    const r = await request("/api/v1/auth/login", {
      method: "POST",
      body: { identifier: stu.email, password: stu.pw },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.redirectTo, "/app");
    const cookie = r.headers.get("set-cookie") ?? "";
    assert.match(cookie, /paramis_session=/);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
  });

  test("invalid password is rejected with a generic message (no account enumeration)", async () => {
    const wrongPw = await request("/api/v1/auth/login", {
      method: "POST",
      body: { identifier: stu.email, password: "WrongPass999" },
    });
    const unknown = await request("/api/v1/auth/login", {
      method: "POST",
      body: { identifier: "nobody-here@example.test", password: "WrongPass999" },
    });
    assert.equal(wrongPw.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrongPw.json.error, unknown.json.error);
  });

  test("unauthenticated API access is rejected", async () => {
    const r = await request("/api/v1/courses");
    assert.equal(r.status, 401);
  });

  test("logout revokes the session server-side", async () => {
    const { jar } = await login(stu.email, stu.pw);
    assert.equal((await request("/api/v1/auth/me", { jar })).status, 200);
    assert.equal((await request("/api/v1/auth/logout", { method: "POST", jar })).status, 200);
    assert.equal((await request("/api/v1/auth/me", { jar })).status, 401);
  });

  test("cross-origin mutating request is blocked (CSRF middleware)", async () => {
    const { jar } = await login(stu.email, stu.pw);
    const r = await request("/api/v1/auth/logout", {
      method: "POST",
      jar,
      headers: { origin: "https://evil.example.com" },
    });
    assert.equal(r.status, 403);
    // session must still be valid because the request was rejected
    assert.equal((await request("/api/v1/auth/me", { jar })).status, 200);
  });

  test("role restriction: student cannot manage users", async () => {
    const { jar } = await login(stu.email, stu.pw);
    assert.equal((await request("/api/v1/users", { jar })).status, 403);
    assert.equal((await request("/api/v1/billing", { jar })).status, 403);
  });

  test("password change: wrong current password is rejected", async () => {
    const org = await createOrg("pwfail");
    try {
      const r = await request("/api/v1/auth/password", {
        method: "POST",
        jar: org.jar,
        body: { currentPassword: "NotMyPass1", newPassword: "BrandNew123" },
      });
      assert.equal(r.status, 400);
    } finally {
      destroyOrg(org.tenantId);
    }
  });

  test("password change: weak new password is rejected by policy", async () => {
    const org = await createOrg("pwweak");
    try {
      const r = await request("/api/v1/auth/password", {
        method: "POST",
        jar: org.jar,
        body: { currentPassword: "TestPass123", newPassword: "short" },
      });
      assert.equal(r.status, 400);
    } finally {
      destroyOrg(org.tenantId);
    }
  });

  test("password change succeeds, revokes OTHER sessions and keeps the current one", async () => {
    const org = await createOrg("pwok");
    try {
      const other = await request("/api/v1/auth/login", {
        method: "POST",
        body: { identifier: org.email, password: "TestPass123" },
      });
      const otherJar = { cookie: other.headers.get("set-cookie").split(";")[0] };

      const change = await request("/api/v1/auth/password", {
        method: "POST",
        jar: org.jar,
        body: { currentPassword: "TestPass123", newPassword: "BrandNew456" },
      });
      assert.equal(change.status, 200);

      assert.equal((await request("/api/v1/auth/me", { jar: org.jar })).status, 200, "current session kept");
      assert.equal((await request("/api/v1/auth/me", { jar: otherJar })).status, 401, "other session revoked");

      const oldLogin = await request("/api/v1/auth/login", {
        method: "POST",
        body: { identifier: org.email, password: "TestPass123" },
      });
      assert.equal(oldLogin.status, 401, "old password no longer works");
      const newLogin = await request("/api/v1/auth/login", {
        method: "POST",
        body: { identifier: org.email, password: "BrandNew456" },
      });
      assert.equal(newLogin.status, 200, "new password works");
    } finally {
      destroyOrg(org.tenantId);
    }
  });

  test("created users never receive the shared demo password", async () => {
    const org = await createOrg("pwgen");
    try {
      const r = await request("/api/v1/users", {
        method: "POST",
        jar: org.jar,
        body: { fullName: "کاربر موقت", email: `temp-${Date.now()}@example.test`, role: "student" },
      });
      assert.equal(r.status, 201);
      const temp = Object.values(r.json.temporaryPasswords ?? {})[0];
      assert.ok(temp && temp.length >= 8, "a generated temporary password is returned once");
      assert.notEqual(temp, DEMO_PASSWORD);
      const demoLogin = await request("/api/v1/auth/login", {
        method: "POST",
        body: { identifier: Object.keys(r.json.temporaryPasswords)[0], password: DEMO_PASSWORD },
      });
      assert.equal(demoLogin.status, 401, "shared default password is rejected");
    } finally {
      destroyOrg(org.tenantId);
    }
  });

  test("database: session tokens are stored hashed, never in plaintext", async () => {
    const { jar } = await login(stu.email, stu.pw);
    const raw = jar.cookie.split("=")[1];
    const count = sql(`SELECT count(*) FROM auth_sessions WHERE token_hash = '${raw}'`);
    assert.equal(count, "0", "raw cookie value must not appear in the database");
    await request("/api/v1/auth/logout", { method: "POST", jar });
  });
});
