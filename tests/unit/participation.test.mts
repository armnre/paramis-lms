import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";

const p = await import("../../src/lib/participation.ts");

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(secret: string, payload: object = { exp: Math.floor(Date.now() / 1000) + 60 }) {
  const h = b64({ alg: "HS512", typ: "JWT" });
  const b = b64(payload);
  return `${h}.${b}.${crypto.createHmac("sha512", secret).update(`${h}.${b}`).digest("base64url")}`;
}

test("accepts a JWT signed with the shared secret, rejects others", () => {
  assert.equal(p.verifyBbbJwt(jwt("s3cret"), "s3cret"), true);
  assert.equal(p.verifyBbbJwt(jwt("wrong"), "s3cret"), false);
  assert.equal(p.verifyBbbJwt(jwt("s3cret", { exp: 1 }), "s3cret"), false);
  assert.equal(p.verifyBbbJwt("garbage", "s3cret"), false);
});

test("parses BBB analytics payload", () => {
  const r = p.parseBbbAnalytics({
    data: {
      metadata: { meeting_id: "prm-x-1" },
      attendees: [{
        ext_user_id: "11111111-1111-4111-8111-111111111111", name: "علی", moderator: false, duration: 3000,
        sessions: [{ joins: [{ timestamp: "2026-01-01T10:00:00Z" === "" ? 0 : 1767261600 }], lefts: [{ timestamp: 1767264600 }] }],
        engagement: { chats: 4, talk_time: 120, raisehand: 2, poll_votes: 1 },
      }],
    },
  });
  assert.equal(r.meetingId, "prm-x-1");
  assert.equal(r.attendees[0].chats, 4);
  assert.equal(r.attendees[0].joins[0], 1767261600000);
});

test("participation score is bounded and rewards engagement", () => {
  const idle = p.participationScore({ attendancePercent: 100, talkSeconds: 0, chats: 0, raiseHands: 0, pollVotes: 0 });
  const active = p.participationScore({ attendancePercent: 100, talkSeconds: 600, chats: 10, raiseHands: 5, pollVotes: 5 });
  assert.equal(idle, 50);
  assert.equal(active, 100);
});

test("late / present / absent status", () => {
  assert.equal(p.attendanceStatus(undefined, 0, 10), "absent");
  assert.equal(p.attendanceStatus(5 * 60000, 0, 10), "present");
  assert.equal(p.attendanceStatus(15 * 60000, 0, 10), "late");
});
