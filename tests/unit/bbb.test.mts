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
