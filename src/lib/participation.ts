import crypto from "crypto";

/**
 * BigBlueButton learning-analytics → Paramis attendance & participation.
 * BBB (2.4+/3.0) POSTs a JSON report to `meta_analytics-callback-url` when a
 * meeting ends, signed with a HS512 JWT (Authorization: Bearer) using the shared secret.
 */

export interface BbbAttendeeReport {
  extId: string;
  name?: string;
  moderator?: boolean;
  duration: number; // seconds in room
  joins: number[];  // epoch ms
  lefts: number[];
  chats: number;
  talkSeconds: number;
  raiseHands: number;
  pollVotes: number;
}

function b64urlDecode(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

/** Verifies a HS512 (or HS256) JWT signed with the BBB shared secret. */
export function verifyBbbJwt(token: string, secret: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 3 || !secret) return false;
  let header: { alg?: string };
  try { header = JSON.parse(b64urlDecode(parts[0]).toString()); } catch { return false; }
  const algo = header.alg === "HS512" ? "sha512" : header.alg === "HS256" ? "sha256" : null;
  if (!algo) return false;
  const expected = crypto.createHmac(algo, secret).update(`${parts[0]}.${parts[1]}`).digest();
  const given = b64urlDecode(parts[2]);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false;
  try {
    const payload = JSON.parse(b64urlDecode(parts[1]).toString()) as { exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) return false;
  } catch { return false; }
  return true;
}

type Json = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const toMs = (v: unknown) => { const n = num(v); return n < 1e12 ? n * 1000 : n; };

/** Parses BBB's analytics payload ({ data: { metadata, duration, attendees[] } }). */
export function parseBbbAnalytics(body: unknown): { meetingId: string; attendees: BbbAttendeeReport[] } {
  const root = (body ?? {}) as Json;
  const data = ((root.data ?? root) as Json) || {};
  const meta = (data.metadata ?? {}) as Json;
  const meetingId = String(meta.meeting_id ?? meta.meetingId ?? root.meeting_id ?? data.meeting_id ?? "");
  const list = Array.isArray(data.attendees) ? (data.attendees as Json[]) : [];
  const attendees = list
    .map((a) => {
      const e = (a.engagement ?? {}) as Json;
      const sessions = Array.isArray(a.sessions) ? (a.sessions as Json[]) : [];
      return {
        extId: String(a.ext_user_id ?? a.extId ?? a.externalUserId ?? ""),
        name: a.name ? String(a.name) : undefined,
        moderator: Boolean(a.moderator),
        duration: num(a.duration),
        joins: sessions.flatMap((s) => (Array.isArray(s.joins) ? (s.joins as Json[]).map((j) => toMs(j.timestamp ?? j)) : [])),
        lefts: sessions.flatMap((s) => (Array.isArray(s.lefts) ? (s.lefts as Json[]).map((l) => toMs(l.timestamp ?? l)) : [])),
        chats: num(e.chats),
        talkSeconds: num(e.talk_time ?? e.talkTime),
        raiseHands: num(e.raisehand ?? e.raiseHand),
        pollVotes: num(e.poll_votes ?? e.pollVotes),
      };
    })
    .filter((a) => a.extId);
  return { meetingId, attendees };
}

/**
 * Participation score 0–100: 50 for presence (scaled by attendance %),
 * then talk (up to 20), chat (up to 15), raised hands (up to 8), poll votes (up to 7).
 */
export function participationScore(r: { attendancePercent: number; talkSeconds: number; chats: number; raiseHands: number; pollVotes: number }): number {
  const presence = (Math.min(100, Math.max(0, r.attendancePercent)) / 100) * 50;
  const talk = Math.min(20, (r.talkSeconds / 300) * 20);
  const chat = Math.min(15, r.chats * 3);
  const hands = Math.min(8, r.raiseHands * 4);
  const polls = Math.min(7, r.pollVotes * 3.5);
  return Math.round(presence + talk + chat + hands + polls);
}

/** Attendance status from first join vs. scheduled start. */
export function attendanceStatus(firstJoinMs: number | undefined, startMs: number, lateThresholdMinutes: number): "present" | "late" | "absent" {
  if (!firstJoinMs) return "absent";
  return firstJoinMs - startMs > lateThresholdMinutes * 60000 ? "late" : "present";
}
