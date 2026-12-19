import { test } from "node:test";
import assert from "node:assert/strict";

process.env.BBB_SERVER_URL = "https://bbb.example.com/bigbluebutton/";
process.env.BBB_SHARED_SECRET = "secret";
const bbb = await import("../../src/lib/bbb.ts");

test("classroom is Persian, branded and fast for students", () => {
  const s = bbb.paramisClientSettings("attendee");
  assert.equal(s["userdata-bbb_override_default_locale"], "fa");
  assert.equal(s["userdata-bbb_skip_check_audio"], "true");
  assert.equal(s["userdata-bbb_auto_share_webcam"], "false");
  assert.match(s["userdata-bbb_client_title"], /پارامیس/);
  assert.match(s["userdata-bbb_custom_style"], /Vazirmatn/);
});

test("teachers see participants and keep the audio check", () => {
  const s = bbb.paramisClientSettings("moderator");
  assert.equal(s["userdata-bbb_show_participants_on_login"], "true");
  assert.equal(s["userdata-bbb_skip_check_audio"], "false");
});

test("the injected skin uses brand colours and contains no unsafe markup", () => {
  assert.match(bbb.PARAMIS_BBB_STYLE, /#2347E8/);
  assert.doesNotMatch(bbb.PARAMIS_BBB_STYLE, /<|javascript:|@import/i);
});

test("create call carries Persian welcome and teacher guide", async () => {
  const orig = globalThis.fetch;
  let called = "";
  globalThis.fetch = (async (u: string) => { called = String(u); return new Response("<response><returncode>SUCCESS</returncode></response>"); }) as typeof fetch;
  try {
    const r = await bbb.createBbbMeeting({ meetingID: "m", name: "ریاضی", moderatorPW: "a", attendeePW: "b", maxParticipants: 50, record: true, durationMinutes: 90, tenantId: "t" });
    assert.equal(r.ok, true);
    const q = new URL(called).searchParams;
    assert.match(q.get("welcome") ?? "", /ریاضی/);
    assert.match(q.get("moderatorOnlyMessage") ?? "", /حضور و غیاب/);
    assert.equal(q.get("notifyRecordingIsOn"), "true");
  } finally { globalThis.fetch = orig; }
});
