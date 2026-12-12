/** Live check against a BBB server: create → info → join link → end. Usage: BBB_SERVER_URL=… BBB_SHARED_SECRET=… npx tsx scripts/bbb-smoke.ts */
if (!process.env.BBB_SERVER_URL || !process.env.BBB_SHARED_SECRET) { console.log("Set BBB_SERVER_URL and BBB_SHARED_SECRET to run the live check."); process.exit(0); }
import { createBbbMeeting, getBbbMeetingInfo, buildBbbJoinSignature, endBbbMeeting } from "../src/lib/bbb.ts";
const id = `paramis-smoke-${Date.now()}`;
const created = await createBbbMeeting({ meetingID: id, name: "Paramis Smoke Test", moderatorPW: "mod-x", attendeePW: "att-x", maxParticipants: 10, record: false, durationMinutes: 15, tenantId: "smoke" });
console.log("create:", created.ok, created.mode);
console.log("info:", await getBbbMeetingInfo(id));
const join = buildBbbJoinSignature({ sessionId: "s", meetingID: id, fullName: "Paramis Tester", password: "mod-x", userID: "u1", role: "moderator", oneTimeToken: "t" });
const res = await fetch(join.externalUrl!, { redirect: "manual" });
console.log("join:", res.status, res.headers.get("location")?.slice(0, 80));
console.log("end:", (await endBbbMeeting({ meetingID: id, moderatorPW: "mod-x" })).ok);
if (!created.ok) process.exit(1);
