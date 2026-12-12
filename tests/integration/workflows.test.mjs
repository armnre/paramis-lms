// End-to-end API workflows: scheduling, files, assignments, exams, notifications.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { request, createOrg, destroyOrg, login } from "./helpers.mjs";

const at = (minutesFromNow) => new Date(Date.now() + minutesFromNow * 60_000).toISOString();

describe("workflows (real API + database)", () => {
  const ctx = {};
  let org;

  before(async () => {
    org = await createOrg("flow");
    const course = await request("/api/v1/courses", { method: "POST", jar: org.jar, body: { code: "FL-1", title: "دوره جریان" } });
    ctx.course = course.json.course.id;
    const cls = await request("/api/v1/classes", {
      method: "POST",
      jar: org.jar,
      body: { courseId: ctx.course, code: "FL-C1", title: "کلاس جریان", capacity: 20, scheduleLabel: "یکشنبه" },
    });
    ctx.cls = cls.json.class.id;

    // Two students created through the admin API (receive one-time temporary passwords)
    const created = await request("/api/v1/users", {
      method: "POST",
      jar: org.jar,
      body: { fullName: "دانشجوی یک", email: `s1-${Date.now()}@example.test`, role: "student" },
    });
    assert.equal(created.status, 201, created.text);
    ctx.s1Email = created.json.created[0].email;
    ctx.s1Id = created.json.created[0].userId;
    ctx.s1Pw = created.json.temporaryPasswords[ctx.s1Email];

    const created2 = await request("/api/v1/users", {
      method: "POST",
      jar: org.jar,
      body: { fullName: "دانشجوی دو", email: `s2-${Date.now()}@example.test`, role: "student" },
    });
    ctx.s2Email = created2.json.created[0].email;
    ctx.s2Pw = created2.json.temporaryPasswords[ctx.s2Email];
    ctx.s2Id = created2.json.created[0].userId;

    for (const id of [ctx.s1Id, ctx.s2Id]) {
      const enr = await request(`/api/v1/classes/${ctx.cls}/enrollments`, { method: "POST", jar: org.jar, body: { userId: id } });
      assert.equal(enr.status, 201, enr.text);
    }

    const s1 = await login(ctx.s1Email, ctx.s1Pw);
    ctx.s1Jar = s1.jar;
    const s2 = await login(ctx.s2Email, ctx.s2Pw);
    ctx.s2Jar = s2.jar;
  });

  after(() => {
    if (org) destroyOrg(org.tenantId);
  });

  test("scheduling: overlapping session for the same class is rejected (409)", async () => {
    const first = await request("/api/v1/sessions", {
      method: "POST",
      jar: org.jar,
      body: { classId: ctx.cls, title: "جلسه اول", scheduledStartAt: at(60 * 48), durationMinutes: 60 },
    });
    assert.equal(first.status, 201, first.text);
    ctx.s1Session = first.json.session.id;

    const clash = await request("/api/v1/sessions", {
      method: "POST",
      jar: org.jar,
      body: { classId: ctx.cls, title: "جلسه تداخلی", scheduledStartAt: at(60 * 48 + 30), durationMinutes: 60 },
    });
    assert.equal(clash.status, 409);

    const adjacent = await request("/api/v1/sessions", {
      method: "POST",
      jar: org.jar,
      body: { classId: ctx.cls, title: "جلسه بعدی", scheduledStartAt: at(60 * 49), durationMinutes: 60 },
    });
    assert.equal(adjacent.status, 201, "back-to-back sessions do not overlap");
    ctx.s2Session = adjacent.json.session.id;
  });

  test("scheduling: reschedule into a conflicting slot is rejected; valid reschedule notifies students", async () => {
    const conflict = await request(`/api/v1/sessions/${ctx.s2Session}`, {
      method: "PATCH",
      jar: org.jar,
      body: { scheduledStartAt: at(60 * 48 + 15), durationMinutes: 30 },
    });
    assert.equal(conflict.status, 409);

    const ok = await request(`/api/v1/sessions/${ctx.s2Session}`, {
      method: "PATCH",
      jar: org.jar,
      body: { scheduledStartAt: at(60 * 72), durationMinutes: 75 },
    });
    assert.equal(ok.status, 200, ok.text);

    const notes = await request("/api/v1/notifications", { jar: ctx.s1Jar });
    assert.ok(notes.json.notifications.some((n) => n.title.includes("تغییر زمان جلسه")), "student notified of reschedule");
  });

  test("scheduling: cancel marks session cancelled and notifies enrolled students", async () => {
    const r = await request(`/api/v1/sessions/${ctx.s2Session}`, { method: "PATCH", jar: org.jar, body: { status: "cancelled" } });
    assert.equal(r.status, 200);
    assert.equal(r.json.session.status, "cancelled");
    const notes = await request("/api/v1/notifications", { jar: ctx.s2Jar });
    assert.ok(notes.json.notifications.some((n) => n.title.includes("لغو جلسه")));
  });

  test("students cannot reschedule sessions (authorization on the server)", async () => {
    const r = await request(`/api/v1/sessions/${ctx.s1Session}`, {
      method: "PATCH",
      jar: ctx.s1Jar,
      body: { scheduledStartAt: at(60 * 96), durationMinutes: 60 },
    });
    assert.equal(r.status, 403);
  });

  test("uploads: valid PDF is stored with a server-generated name and sniffed MIME type", async () => {
    const form = new FormData();
    form.append("file", new Blob([Buffer.from("%PDF-1.7\n%test\n")], { type: "application/pdf" }), "../../evil name.pdf");
    form.append("purpose", "submission");
    const r = await request("/api/v1/files", { method: "POST", jar: ctx.s1Jar, raw: form });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.json.file.mimeType, "application/pdf");
    assert.ok(!r.json.file.originalName.includes("/"), "path separators stripped from display name");
    ctx.pdfId = r.json.file.id;
  });

  test("uploads: disguised file (text content named .pdf) is rejected by magic-byte check", async () => {
    const form = new FormData();
    form.append("file", new Blob([Buffer.from("<script>alert(1)</script>")], { type: "application/pdf" }), "x.pdf");
    form.append("purpose", "submission");
    const r = await request("/api/v1/files", { method: "POST", jar: ctx.s1Jar, raw: form });
    assert.equal(r.status, 415);
  });

  test("uploads: oversized file is rejected (413)", async () => {
    const big = Buffer.alloc(26 * 1024 * 1024);
    big.write("%PDF-1.4", 0);
    const form = new FormData();
    form.append("file", new Blob([big], { type: "application/pdf" }), "big.pdf");
    form.append("purpose", "submission");
    const r = await request("/api/v1/files", { method: "POST", jar: ctx.s1Jar, raw: form });
    assert.equal(r.status, 413);
  });

  test("uploads: students cannot upload course materials (role check)", async () => {
    const form = new FormData();
    form.append("file", new Blob([Buffer.from("%PDF-1.4 x")], { type: "application/pdf" }), "m.pdf");
    form.append("purpose", "material");
    const r = await request("/api/v1/files", { method: "POST", jar: ctx.s1Jar, raw: form });
    assert.equal(r.status, 403);
  });

  test("assignments: file submission is linked; only owner and graders can download it", async () => {
    const asg = await request("/api/v1/assignments", {
      method: "POST",
      jar: org.jar,
      body: { classId: ctx.cls, title: "تکلیف فایل", dueAt: at(60 * 24 * 7), maxScore: 20, description: "ارسال فایل" },
    });
    assert.equal(asg.status, 201, asg.text);
    ctx.asg = asg.json.assignment.id;

    const sub = await request(`/api/v1/assignments/${ctx.asg}/submit`, {
      method: "POST",
      jar: ctx.s1Jar,
      body: { answerText: "پاسخ با فایل پیوست", fileId: ctx.pdfId },
    });
    assert.equal(sub.status, 201, sub.text);
    assert.equal(sub.json.submission.attachmentUrl, `/api/v1/files/${ctx.pdfId}`);

    const ownerDl = await request(`/api/v1/files/${ctx.pdfId}`, { jar: ctx.s1Jar });
    assert.equal(ownerDl.status, 200);
    assert.equal(ownerDl.headers.get("content-disposition")?.startsWith("attachment"), true);
    assert.match(ownerDl.headers.get("content-security-policy") ?? "", /sandbox/);

    const graderDl = await request(`/api/v1/files/${ctx.pdfId}`, { jar: org.jar });
    assert.equal(graderDl.status, 200, "instructor/owner can grade-download");

    const peerDl = await request(`/api/v1/files/${ctx.pdfId}`, { jar: ctx.s2Jar });
    assert.equal(peerDl.status, 404, "classmate cannot access another student's submission");
  });

  test("assignments: a file uploaded by someone else cannot be attached", async () => {
    const r = await request(`/api/v1/assignments/${ctx.asg}/submit`, {
      method: "POST",
      jar: ctx.s2Jar,
      body: { answerText: "تلاش برای پیوست فایل دیگری", fileId: ctx.pdfId },
    });
    assert.equal(r.status, 400);
  });

  test("exams: answer key is hidden from students; full attempt with draft save and submit", async () => {
    const now = Date.now();
    const exam = await request("/api/v1/exams", {
      method: "POST",
      jar: org.jar,
      body: {
        classId: ctx.cls,
        title: "آزمون جریان",
        durationMinutes: 30,
        maxAttempts: 2,
        startsAt: new Date(now - 60_000).toISOString(),
        endsAt: new Date(now + 3600_000).toISOString(),
        questions: [
          { id: "q1", type: "mcq", prompt: "۲ + ۲ = ?", options: ["۳", "۴"], correctAnswer: "۴", points: 10 },
          { id: "q2", type: "true_false", prompt: "زمین گرد است", options: ["صحیح", "غلط"], correctAnswer: "صحیح", points: 10 },
        ],
      },
    });
    assert.equal(exam.status, 201, exam.text);
    ctx.exam = exam.json.exam.id;

    const list = await request("/api/v1/exams", { jar: ctx.s1Jar });
    assert.ok(!list.text.includes("correctAnswer"), "student payload contains no answer key");

    const submitWithoutStart = await request(`/api/v1/exams/${ctx.exam}/attempt`, { method: "POST", jar: ctx.s1Jar, body: { answers: {} } });
    assert.equal(submitWithoutStart.status, 409, "submission requires an opened attempt");

    const start = await request(`/api/v1/exams/${ctx.exam}/start`, { method: "POST", jar: ctx.s1Jar });
    assert.equal(start.status, 201, start.text);
    assert.ok(start.json.deadline, "server returns authoritative deadline");

    const draft = await request(`/api/v1/exams/${ctx.exam}/attempt`, { method: "PATCH", jar: ctx.s1Jar, body: { answers: { q1: "۴" } } });
    assert.equal(draft.status, 200);

    const submit = await request(`/api/v1/exams/${ctx.exam}/attempt`, {
      method: "POST",
      jar: ctx.s1Jar,
      body: { answers: { q1: "۴", q2: "صحیح" } },
    });
    assert.equal(submit.status, 200, submit.text);
    assert.equal(submit.json.attempt.score, 20);
    assert.equal(submit.json.autoSubmitted, false);
  });

  test("exams: a timed-out attempt is auto-submitted from the last saved draft (server-enforced)", async () => {
    const now = Date.now();
    const exam = await request("/api/v1/exams", {
      method: "POST",
      jar: org.jar,
      body: {
        classId: ctx.cls,
        title: "آزمون زمان‌دار",
        durationMinutes: 5,
        maxAttempts: 1,
        // window closes 4 seconds from now, so the effective deadline is ~4s
        startsAt: new Date(now - 60_000).toISOString(),
        endsAt: new Date(now + 4_000).toISOString(),
        questions: [{ id: "t1", type: "mcq", prompt: "پرسش", options: ["الف", "ب"], correctAnswer: "ب", points: 20 }],
      },
    });
    assert.equal(exam.status, 201, exam.text);

    const start = await request(`/api/v1/exams/${exam.json.exam.id}/start`, { method: "POST", jar: ctx.s2Jar });
    assert.equal(start.status, 201, start.text);
    const save = await request(`/api/v1/exams/${exam.json.exam.id}/attempt`, { method: "PATCH", jar: ctx.s2Jar, body: { answers: { t1: "ب" } } });
    assert.equal(save.status, 200, "draft saved before the deadline");

    await new Promise((r) => setTimeout(r, 6_000));

    const late = await request(`/api/v1/exams/${exam.json.exam.id}/attempt`, { method: "PATCH", jar: ctx.s2Jar, body: { answers: { t1: "الف" } } });
    assert.equal(late.status, 410, "late draft is refused");
    assert.equal(late.json.expired, true);
    assert.equal(late.json.score, 20, "expired attempt graded from the saved draft, not the late answer");

    const again = await request(`/api/v1/exams/${exam.json.exam.id}/attempt`, { method: "POST", jar: ctx.s2Jar, body: { answers: { t1: "الف" } } });
    assert.equal(again.status, 409, "no second submission after expiry");
  });

  test("notifications: unread count updates and mark-all-read works", async () => {
    const before = await request("/api/v1/auth/me", { jar: ctx.s1Jar });
    assert.ok(before.json.unreadNotifications > 0);
    const r = await request("/api/v1/notifications", { method: "PATCH", jar: ctx.s1Jar, body: {} });
    assert.equal(r.status, 200);
    const after = await request("/api/v1/auth/me", { jar: ctx.s1Jar });
    assert.equal(after.json.unreadNotifications, 0);
  });

  test("user creation: weak password rejected by server policy", async () => {
    const r = await request("/api/v1/users", {
      method: "POST",
      jar: org.jar,
      body: { fullName: "ضعیف", email: `weak-${Date.now()}@example.test`, role: "student", password: "abcdefgh" },
    });
    assert.equal(r.status, 400);
  });
});
