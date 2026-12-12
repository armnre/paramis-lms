// RELEASE-BLOCKING: tenant isolation through the real HTTP API and the database.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { request, createOrg, destroyOrg, sql, login, provisionMember } from "./helpers.mjs";

const future = (hours) => new Date(Date.now() + hours * 3600_000).toISOString();

describe("tenant isolation (release-blocking)", () => {
  let A;
  let B;
  const ids = {};

  before(async () => {
    A = await createOrg("isoa");
    B = await createOrg("isob");
    const bCourse = await request("/api/v1/courses", { method: "POST", jar: B.jar, body: { code: "ISO-B1", title: "دوره سازمان B" } });
    assert.equal(bCourse.status, 201, bCourse.text);
    ids.bCourse = bCourse.json.course.id;

    const course = await request("/api/v1/courses", {
      method: "POST",
      jar: A.jar,
      body: { code: "ISO-A1", title: "دوره محرمانه سازمان A", description: "داده خصوصی" },
    });
    assert.equal(course.status, 201, course.text);
    ids.course = course.json.course.id;

    const cls = await request("/api/v1/classes", {
      method: "POST",
      jar: A.jar,
      body: { courseId: ids.course, code: "ISO-CA", title: "کلاس محرمانه A", capacity: 10, scheduleLabel: "شنبه ۱۰" },
    });
    assert.equal(cls.status, 201, cls.text);
    ids.cls = cls.json.class.id;

    const sess = await request("/api/v1/sessions", {
      method: "POST",
      jar: A.jar,
      body: { classId: ids.cls, title: "جلسه محرمانه A", scheduledStartAt: future(48), durationMinutes: 60 },
    });
    assert.equal(sess.status, 201, sess.text);
    ids.session = sess.json.session.id;

    const mat = await request("/api/v1/materials", {
      method: "POST",
      jar: A.jar,
      body: { courseId: ids.course, title: "جزوه محرمانه A", category: "article", contentBody: "متن محرمانه سازمان A" },
    });
    assert.equal(mat.status, 201, mat.text);
    ids.material = mat.json.material.id;

    const pdf = Buffer.from("%PDF-1.4\n% private tenant A document\n%%EOF\n");
    const form = new FormData();
    form.append("file", new Blob([pdf], { type: "application/pdf" }), "private-a.pdf");
    form.append("purpose", "material");
    const up = await request("/api/v1/files", { method: "POST", jar: A.jar, raw: form });
    assert.equal(up.status, 201, up.text);
    ids.file = up.json.file.id;

    const inv = await request("/api/v1/billing", { jar: A.jar });
    ids.invoices = inv.json.invoices.map((i) => i.id);

    // A user that belongs to BOTH organizations (invited into B by its email)
    ids.multi = await provisionMember(A, "instructor");
    const invite = await request("/api/v1/users", {
      method: "POST",
      jar: B.jar,
      body: { fullName: "عضو چندسازمانی", email: ids.multi.email, role: "instructor" },
    });
    assert.equal(invite.status, 201, invite.text);
  });

  after(() => {
    if (A) destroyOrg(A.tenantId);
    if (B) destroyOrg(B.tenantId);
  });

  test("Tenant B cannot read Tenant A course by id (IDOR)", async () => {
    const r = await request(`/api/v1/courses/${ids.course}`, { jar: B.jar });
    assert.equal(r.status, 404);
    assert.doesNotMatch(r.text, /محرمانه/);
  });

  test("Tenant B course list does not contain Tenant A data", async () => {
    const r = await request("/api/v1/courses", { jar: B.jar });
    assert.equal(r.status, 200);
    assert.ok(!r.json.courses.some((c) => c.id === ids.course));
    assert.ok(!r.text.includes("ISO-A1"));
  });

  test("Tenant B cannot modify or archive Tenant A course", async () => {
    const patch = await request(`/api/v1/courses/${ids.course}`, { method: "PATCH", jar: B.jar, body: { title: "hacked" } });
    const del = await request(`/api/v1/courses/${ids.course}`, { method: "DELETE", jar: B.jar });
    assert.equal(patch.status, 404);
    assert.equal(del.status, 404);
    assert.equal(sql(`SELECT title FROM courses WHERE id='${ids.course}'`), "دوره محرمانه سازمان A");
  });

  test("Tenant B cannot read or enrol into Tenant A class", async () => {
    const get = await request(`/api/v1/classes/${ids.cls}`, { jar: B.jar });
    assert.equal(get.status, 404);
    const enrolSelf = await request(`/api/v1/classes/${ids.cls}/enrollments`, {
      method: "POST",
      jar: B.jar,
      body: { userId: "00000000-0000-4000-8000-000000000001", role: "student" },
    });
    assert.ok([403, 404].includes(enrolSelf.status), `expected 403/404, got ${enrolSelf.status}`);
  });

  test("Tenant B cannot read, join or start Tenant A session", async () => {
    assert.equal((await request(`/api/v1/sessions/${ids.session}`, { jar: B.jar })).status, 404);
    assert.equal((await request(`/api/v1/sessions/${ids.session}/join`, { method: "POST", jar: B.jar })).status, 404);
    assert.equal((await request(`/api/v1/sessions/${ids.session}/start`, { method: "POST", jar: B.jar })).status, 404);
    assert.equal((await request(`/api/v1/sessions/${ids.session}`, { method: "PATCH", jar: B.jar, body: { status: "cancelled" } })).status, 404);
  });

  test("Tenant B materials list does not expose Tenant A content", async () => {
    const r = await request("/api/v1/materials", { jar: B.jar });
    assert.equal(r.status, 200);
    assert.ok(!r.json.materials.some((m) => m.id === ids.material));
    assert.ok(!r.text.includes("متن محرمانه"));
  });

  test("Tenant B cannot download, delete or link Tenant A files", async () => {
    const get = await request(`/api/v1/files/${ids.file}`, { jar: B.jar });
    const del = await request(`/api/v1/files/${ids.file}`, { method: "DELETE", jar: B.jar });
    assert.equal(get.status, 404);
    assert.equal(del.status, 404);
    const linked = await request("/api/v1/materials", {
      method: "POST",
      jar: B.jar,
      body: { courseId: ids.bCourse, title: "پیوند فایل دیگران", category: "pdf", fileId: ids.file },
    });
    assert.equal(linked.status, 404, "cross-tenant fileId must not link");
  });

  test("Tenant A file is still accessible to its owner (positive control)", async () => {
    const r = await request(`/api/v1/files/${ids.file}`, { jar: A.jar });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  });

  test("Tenant B reports and dashboards count only Tenant B data", async () => {
    const r = await request("/api/v1/reports/dashboard", { jar: B.jar });
    assert.equal(r.status, 200);
    // B created exactly one course in setup; a leak from A would make this 2.
    assert.equal(r.json.kpis.coursesCount, 1);
    assert.equal(r.json.kpis.classesCount, 0);
    assert.equal(r.json.kpis.recordingsCount, 0);
  });

  test("Tenant B billing shows no Tenant A invoices", async () => {
    const r = await request("/api/v1/billing", { jar: B.jar });
    assert.equal(r.status, 200);
    for (const invId of ids.invoices) {
      assert.ok(!r.json.invoices.some((i) => i.id === invId));
    }
  });

  test("Tenant B attendance and recordings reports are empty of Tenant A rows", async () => {
    const att = await request("/api/v1/attendance", { jar: B.jar });
    const rec = await request("/api/v1/recordings", { jar: B.jar });
    assert.equal(att.json.records.length, 0);
    assert.equal(rec.json.recordings.length, 0);
  });

  test("Tenant switching: a user cannot switch into an organization they do not belong to", async () => {
    const r = await request("/api/v1/auth/switch-tenant", {
      method: "POST",
      jar: B.jar,
      body: { tenantId: A.tenantId },
    });
    assert.equal(r.status, 403);
  });

  test("Tenant switching: multi-tenant user only sees the tenant they switched into", async () => {
    const { jar } = await login(ids.multi.email, ids.multi.pw);
    const me = await request("/api/v1/auth/me", { jar });
    const tenantA = me.json.memberships.find((m) => m.slug === A.slug);
    const tenantB = me.json.memberships.find((m) => m.slug === B.slug);
    assert.ok(tenantA && tenantB, "user is a member of both organizations");

    await request("/api/v1/auth/switch-tenant", { method: "POST", jar, body: { tenantId: tenantA.tenantId } });
    const inA = await request("/api/v1/courses", { jar });
    assert.ok(inA.json.courses.every((c) => c.code !== "ISO-B1"), "org A view has no org B course");

    await request("/api/v1/auth/switch-tenant", { method: "POST", jar, body: { tenantId: tenantB.tenantId } });
    const inB = await request("/api/v1/courses", { jar });
    assert.ok(inB.json.courses.every((c) => c.code !== "ISO-A1"), "org B view has no org A course");
  });

  test("Org A owner cannot read Org B course by id (direct URL tampering)", async () => {
    const r = await request(`/api/v1/courses/${ids.bCourse}`, { jar: A.jar });
    assert.equal(r.status, 404);
  });

  test("malformed or oversized IDs fail safely (no 500, no data)", async () => {
    const r1 = await request("/api/v1/courses/not-a-uuid", { jar: B.jar });
    const r2 = await request("/api/v1/files/' OR 1=1 --", { jar: B.jar });
    assert.ok([400, 404].includes(r1.status));
    assert.ok([400, 404].includes(r2.status));
    assert.notEqual(r2.status, 500);
  });

  test("database: every tenant-owned table enforces RLS with FORCE (defense in depth)", async () => {
    const rows = sql(
      "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('files','courses','classes','class_sessions','materials','submissions','exams','attendance_records','recordings') AND c.relrowsecurity AND c.relforcerowsecurity"
    );
    assert.equal(rows, "9");
  });
});
