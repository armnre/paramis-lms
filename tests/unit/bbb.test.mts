import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";

process.env.BBB_SERVER_URL = "https://bbb.example.com/bigbluebutton/";
process.env.BBB_SHARED_SECRET = "secret";
const bbb = await import("../../src/lib/bbb.ts");

test("normalises the API base URL", () => {
  assert.equal(bbb.getBbbApiBase(), "https://bbb.example.com/bigbluebutton/api");
});

test("signs calls with the BBB checksum rule (sha1 by default)", () => {
  const { url, checksum } = bbb.buildSignedBbbUrl("create", { meetingID: "m1", name: "A B" });
  const expected = crypto.createHash("sha1").update("createmeetingID=m1&name=A+Bsecret").digest("hex");
  assert.equal(checksum, expected);
  assert.ok(url.endsWith(`&checksum=${expected}`));
});

test("join links carry the Paramis client customisation and the right role", () => {
  const r = bbb.buildBbbJoinSignature({ sessionId: "s", meetingID: "m", fullName: "علی", password: "p", userID: "u", role: "moderator", oneTimeToken: "t" });
  assert.equal(r.mode, "external_bbb");
  assert.match(r.externalUrl!, /role=MODERATOR/);
  assert.match(r.externalUrl!, /userdata-bbb_override_default_locale=fa/);
  assert.equal(r.joinUrl, "/classroom/s?token=t");
});

test("reads BBB XML tags", () => {
  assert.equal(bbb.readXmlTag("<response><returncode>SUCCESS</returncode></response>", "returncode"), "SUCCESS");
});

test("parses recordings from the BBB response", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = (async () => new Response(
    "<response><returncode>SUCCESS</returncode><recordings><recording><recordID>r1</recordID><startTime>1000</startTime><endTime>601000</endTime><playback><format><url>https://bbb.example.com/playback/r1</url></format></playback></recording></recordings></response>"
  )) as typeof fetch;
  try {
    const recs = await bbb.getBbbRecordings("m1");
    assert.equal(recs.length, 1);
    assert.equal(recs[0].recordID, "r1");
    assert.equal(recs[0].url, "https://bbb.example.com/playback/r1");
  } finally { globalThis.fetch = orig; }
});

test("health check reports a bad secret", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = (async (u: string) => new Response(
    String(u).includes("getMeetings")
      ? "<response><returncode>FAILED</returncode><messageKey>checksumError</messageKey></response>"
      : "<response><returncode>SUCCESS</returncode><version>2.0</version></response>"
  )) as typeof fetch;
  try {
    const h = await bbb.checkBbbHealth();
    assert.equal(h.reachable, true);
    assert.equal(h.secretValid, false);
  } finally { globalThis.fetch = orig; }
});

test("server failures are reported, never thrown", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch;
  try {
    const r = await bbb.createBbbMeeting({ meetingID: "m", name: "n", moderatorPW: "a", attendeePW: "b", maxParticipants: 5, record: false, durationMinutes: 10, tenantId: "t" });
    assert.equal(r.ok, false);
  } finally { globalThis.fetch = orig; }
});
