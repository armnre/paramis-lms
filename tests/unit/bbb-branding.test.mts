import { test } from "node:test";
import assert from "node:assert/strict";

process.env.BBB_SERVER_URL = "https://bbb.example.com/bigbluebutton/";
process.env.BBB_SHARED_SECRET = "secret";
process.env.APP_URL = "https://lms.example.com";
const bbb = await import("../../src/lib/bbb.ts");

test("classroom is Persian, branded and fast for students", () => {
  const s = bbb.paramisClientSettings("attendee");
  assert.equal(s["userdata-bbb_override_default_locale"], "fa");
  assert.equal(s["userdata-bbb_skip_check_audio"], "true");
  assert.equal(s["userdata-bbb_auto_share_webcam"], "false");
  assert.match(s["userdata-bbb_client_title"], /پارامیس/);
  assert.match(s["userdata-bbb_custom_style"], /Vazirmatn/);
  assert.equal(s["userdata-bbb_custom_style_url"], "https://bbb.example.com/paramis/branding.css");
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

async function captureCreate(record: boolean) {
  const orig = globalThis.fetch;
  let called = "";
  globalThis.fetch = (async (u: string) => { called = String(u); return new Response("<response><returncode>SUCCESS</returncode></response>"); }) as typeof fetch;
  try {
    const r = await bbb.createBbbMeeting({ meetingID: "m", name: "ریاضی", moderatorPW: "a", attendeePW: "b", maxParticipants: 50, record, durationMinutes: 90, tenantId: "t", sessionId: "s1" });
    assert.equal(r.ok, true);
    return new URL(called).searchParams;
  } finally { globalThis.fetch = orig; }
}

test("recording is disabled by default even when a caller requests it", async () => {
  delete process.env.FEATURE_RECORDING_ENABLED;
  const q = await captureCreate(true);
  assert.match(q.get("welcome") ?? "", /ریاضی/);
  assert.match(q.get("moderatorOnlyMessage") ?? "", /حضور و غیاب/);
  assert.doesNotMatch(q.get("moderatorOnlyMessage") ?? "", /ضبط/);
  assert.equal(q.get("record"), "false");
  assert.equal(q.get("allowStartStopRecording"), "false");
  assert.equal(q.get("notifyRecordingIsOn"), "false");
  assert.equal(q.get("logo"), "https://bbb.example.com/paramis/logo.svg");
  assert.equal(q.get("darklogo"), "https://bbb.example.com/paramis/darklogo.svg");
  assert.equal(q.get("logoutURL"), "https://lms.example.com/app/sessions?ended=s1");
});

test("recording can be re-enabled later through FEATURE_RECORDING_ENABLED", async () => {
  process.env.FEATURE_RECORDING_ENABLED = "true";
  try {
    const q = await captureCreate(true);
    assert.equal(q.get("record"), "true");
    assert.equal(q.get("allowStartStopRecording"), "true");
    assert.equal(q.get("notifyRecordingIsOn"), "true");
    assert.match(q.get("moderatorOnlyMessage") ?? "", /ضبط/);
  } finally {
    delete process.env.FEATURE_RECORDING_ENABLED;
  }
});
