import test from "node:test";
import assert from "node:assert/strict";
import { generatePublicCode, guestFieldsSchema, validateGuestAnswers } from "../../src/lib/guest-access";
import { fromJalali, toJalali } from "../../src/components/JalaliDateTimePicker";

test("public codes are url-safe, long enough and unique", () => {
  const codes = new Set(Array.from({ length: 500 }, generatePublicCode));
  assert.equal(codes.size, 500);
  for (const c of codes) assert.match(c, /^[a-zA-Z0-9]{8,}$/);
});

test("guest field schema accepts a typical organizer form", () => {
  const r = guestFieldsSchema.safeParse([
    { key: "mobile", label: "شماره موبایل", type: "phone", required: true },
    { key: "city", label: "شهر", type: "text", required: false },
  ]);
  assert.ok(r.success);
});

test("guest answers: required field missing is reported in Persian", () => {
  const fields = [{ key: "mobile", label: "شماره موبایل", type: "phone" as const, required: true }];
  const err = validateGuestAnswers(fields, {});
  assert.ok(err && err.includes("شماره موبایل"));
  assert.equal(validateGuestAnswers(fields, { mobile: "09121234567" }), null);
});

test("jalali conversion round-trips", () => {
  const j = toJalali(new Date(2026, 11, 20));
  assert.deepEqual([j.jy, j.jm, j.jd], [1405, 9, 29]);
  const g = fromJalali(1405, 1, 1);
  assert.equal(g.getFullYear(), 2026);
  assert.equal(g.getMonth(), 2);
  assert.equal(g.getDate(), 21);
});
