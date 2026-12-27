import crypto from "crypto";

/**
 * BigBlueButton server-side adapter for Paramis LMS.
 *
 * - The shared secret never reaches client code.
 * - With BBB_SERVER_URL + BBB_SHARED_SECRET set, real signed API calls are made
 *   (works with "https://host/bigbluebutton" or "https://host/bigbluebutton/api").
 * - BBB_CHECKSUM_ALGORITHM: "sha1" (default, accepted by every BBB version) or
 *   "sha256" / "sha512" (BBB 2.4+).
 * - Without them, Paramis runs its built-in Smart Classroom simulation.
 * - Rooms are customised for Paramis: Persian UI, RTL, branding, logout back to
 *   the platform, and the client tuned for mobile.
 */

type Algo = "sha1" | "sha256" | "sha512";
export type BbbMode = "external_bbb" | "paramis_smart_room";
type ApiCall = "create" | "join" | "end" | "getMeetingInfo" | "isMeetingRunning" | "getRecordings" | "getMeetings";

function getBbbSecret(): string {
  return process.env.BBB_SHARED_SECRET || "paramis-bbb-internal-signing-key-server-only";
}

function getAlgo(): Algo {
  const a = (process.env.BBB_CHECKSUM_ALGORITHM || "sha1").toLowerCase();
  return a === "sha256" || a === "sha512" ? a : "sha1";
}

/** Normalises the server URL to ".../bigbluebutton/api". */
export function getBbbApiBase(): string {
  let base = (process.env.BBB_SERVER_URL || "").trim().replace(/\/+$/, "");
  if (base.endsWith("/api")) return base;
  if (!base.endsWith("/bigbluebutton")) base = `${base}/bigbluebutton`;
  return `${base}/api`;
}

export function isExternalBbbConfigured(): boolean {
  return Boolean(process.env.BBB_SERVER_URL && process.env.BBB_SHARED_SECRET);
}

export function generateBbbMeetingId(tenantSlug: string): string {
  const rand = crypto.randomBytes(10).toString("hex");
  return `prm-${tenantSlug.replace(/[^a-z0-9]/gi, "").slice(0, 12)}-${rand}`;
}

export function generateBbbPassword(prefix: "mod" | "att"): string {
  return `${prefix}-${crypto.randomBytes(12).toString("base64url")}`;
}

export function computeBbbChecksum(apiCall: string, queryString: string): string {
  return crypto.createHash(getAlgo()).update(`${apiCall}${queryString}${getBbbSecret()}`).digest("hex");
}

export function buildSignedBbbUrl(
  apiCall: ApiCall,
  params: Record<string, string | number | boolean | undefined>
): { url: string; checksum: string; mode: BbbMode } {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) search.set(k, String(v));
  const queryString = search.toString();
  const checksum = computeBbbChecksum(apiCall, queryString);

  if (isExternalBbbConfigured()) {
    const sep = queryString ? "&" : "";
    return { url: `${getBbbApiBase()}/${apiCall}?${queryString}${sep}checksum=${checksum}`, checksum, mode: "external_bbb" };
  }
  return {
    url: `bbb-signed://${apiCall}?meetingID=${encodeURIComponent(String(params.meetingID ?? ""))}&checksum=${checksum}`,
    checksum,
    mode: "paramis_smart_room",
  };
}

/** Tiny XML reader for BBB's flat responses. */
export function readXmlTag(xml: string, tag: string): string | undefined {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m?.[1]?.trim();
}

async function callBbb(apiCall: ApiCall, params: Record<string, string | number | boolean | undefined>) {
  const signed = buildSignedBbbUrl(apiCall, params);
  if (signed.mode !== "external_bbb") return { ok: true, xml: "", checksum: signed.checksum, mode: signed.mode };
  try {
    const resp = await fetch(signed.url, { method: "GET", signal: AbortSignal.timeout(30000), cache: "no-store" });
    const xml = await resp.text();
    const ok = resp.ok && readXmlTag(xml, "returncode") === "SUCCESS";
    if (!ok) console.error(`[bbb] ${apiCall} failed`, readXmlTag(xml, "messageKey"), readXmlTag(xml, "message"));
    return { ok, xml, checksum: signed.checksum, mode: signed.mode };
  } catch (err) {
    console.error(`[bbb] ${apiCall} unreachable`, err);
    return { ok: false, xml: "", checksum: signed.checksum, mode: signed.mode };
  }
}

function appUrl(): string {
  return (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
}

export async function createBbbMeeting(params: {
  meetingID: string;
  name: string;
  moderatorPW: string;
  attendeePW: string;
  maxParticipants: number;
  record: boolean;
  durationMinutes: number;
  guestPolicy?: "ALWAYS_ACCEPT" | "ASK_MODERATOR";
  tenantId: string;
  sessionId?: string;
}): Promise<{ ok: boolean; checksum: string; mode: BbbMode }> {
  const base = appUrl();
  const r = await callBbb("create", {
    meetingID: params.meetingID,
    name: params.name,
    moderatorPW: params.moderatorPW,
    attendeePW: params.attendeePW,
    maxParticipants: params.maxParticipants,
    record: params.record,
    autoStartRecording: false,
    allowStartStopRecording: params.record,
    duration: params.durationMinutes,
    guestPolicy: params.guestPolicy ?? "ALWAYS_ACCEPT",
    welcome: `به کلاس «${params.name}» خوش آمدید 👋<br/>برای صحبت، میکروفون را روشن کنید و برای سؤال از «دست بالا» استفاده کنید.`,
    moderatorOnlyMessage: "راهنمای استاد: ضبط را از دکمه‌ی بالای صفحه شروع کنید؛ حضور و غیاب و نمره‌ی مشارکت پس از پایان کلاس خودکار در پارامیس ثبت می‌شود.",
    notifyRecordingIsOn: params.record,
    meetingKeepEvents: true,
    bannerText: "Paramis LMS — کلاس آنلاین",
    bannerColor: "#2347E8",
    logo: base ? `${base}/icons/icon-192.png` : undefined,
    logoutURL: base ? `${base}/app/sessions${params.sessionId ? `?ended=${params.sessionId}` : ""}` : undefined,
    muteOnStart: true,
    webcamsOnlyForModerator: false,
    meetingLayout: "SMART_LAYOUT",
    "meta_tenant-id": params.tenantId,
    "meta_bbb-origin": "Paramis",
    "meta_bbb-origin-server-name": "paramis-lms",
    "meta_analytics-callback-url": base ? `${base}/api/v1/bbb/analytics` : undefined,
    learningDashboardEnabled: true,
  });
  return { ok: r.ok, checksum: r.checksum, mode: r.mode };
}

export async function endBbbMeeting(params: { meetingID: string; moderatorPW: string }): Promise<{ ok: boolean; checksum: string }> {
  const r = await callBbb("end", { meetingID: params.meetingID, password: params.moderatorPW });
  return { ok: r.ok, checksum: r.checksum };
}

export async function getBbbMeetingInfo(meetingID: string): Promise<{
  ok: boolean; running: boolean; participantCount: number; moderatorCount: number; mode: BbbMode;
}> {
  const r = await callBbb("getMeetingInfo", { meetingID });
  return {
    ok: r.ok,
    running: readXmlTag(r.xml, "running") === "true",
    participantCount: Number(readXmlTag(r.xml, "participantCount") ?? 0),
    moderatorCount: Number(readXmlTag(r.xml, "moderatorCount") ?? 0),
    mode: r.mode,
  };
}

export async function getBbbRecordings(meetingID: string): Promise<Array<{ recordID: string; url?: string; startTime?: number; endTime?: number }>> {
  const r = await callBbb("getRecordings", { meetingID });
  if (!r.ok || !r.xml) return [];
  return [...r.xml.matchAll(/<recording>([\s\S]*?)<\/recording>/g)].map(([, rec]) => ({
    recordID: readXmlTag(rec, "recordID") ?? "",
    url: readXmlTag(rec, "url"),
    startTime: Number(readXmlTag(rec, "startTime")) || undefined,
    endTime: Number(readXmlTag(rec, "endTime")) || undefined,
  }));
}

/** Persian, RTL-friendly Paramis skin injected into the BBB 3 client. */
export const PARAMIS_BBB_STYLE = [
  "@import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;800&display=swap');",
  ":root{--color-primary:#2347E8;--color-brand:#2347E8;--btn-primary-bg:#2347E8;--btn-primary-hover-bg:#1A37C2;--border-radius:14px;--color-background:#0A1328}",
  "body,button,input,textarea,select,[class*='label']{font-family:'Vazirmatn',Tahoma,sans-serif!important;letter-spacing:0!important}",
  "body,#app,[class*='layout']{background:#0A1328!important}",
  "[class*='navbar']{background:#0F1C38!important;border-bottom:1px solid rgba(255,255,255,.08)!important}",
  "[class*='actionsbar']{background:#0F1C38!important;border-top:1px solid rgba(255,255,255,.08)!important;padding-bottom:env(safe-area-inset-bottom)!important}",
  "button[class*='primary'],[class*='buttonWrapper'] button[aria-pressed=true]{background:#2347E8!important;border-color:#2347E8!important}",
  "button[class*='primary']:hover{background:#1A37C2!important}",
  "[class*='actionsbar'] button{border-radius:16px!important;transition:transform .12s ease}",
  "[class*='actionsbar'] button:active{transform:scale(.94)}",
  "[class*='userList'],[class*='chat'],[class*='notes'],[class*='poll']{background:#111C33!important;color:#E8EDF7!important}",
  "[class*='chat'] [class*='message']{border-radius:14px!important}",
  "[class*='modal'],[class*='Modal']{border-radius:22px!important;overflow:hidden}",
  "[class*='presentationContainer'],[class*='videoListItem'],[class*='webcam']{border-radius:16px!important;overflow:hidden}",
  "[class*='talkingIndicator'] button{border-radius:999px!important}",
  "[class*='branding'] img{max-height:36px!important;border-radius:10px}",
  "*:focus-visible{outline:2px solid #4C8DFF!important;outline-offset:2px}",
  "::-webkit-scrollbar{width:8px}::-webkit-scrollbar-thumb{background:#2A3A5E;border-radius:99px}",
  "@media (max-width:640px){[class*='actionsbar'] button{min-width:44px;min-height:44px}[class*='navbar']{min-height:48px}}",
].join("");

/** Paramis-specific client customisation applied on every join. */
export function paramisClientSettings(role: "moderator" | "attendee"): Record<string, string> {
  return {
    "userdata-bbb_override_default_locale": "fa",
    "userdata-bbb_auto_join_audio": "true",
    "userdata-bbb_listen_only_mode": "true",
    "userdata-bbb_skip_check_audio": role === "attendee" ? "true" : "false",
    "userdata-bbb_auto_share_webcam": "false",
    "userdata-bbb_show_participants_on_login": role === "moderator" ? "true" : "false",
    "userdata-bbb_show_public_chat_on_login": "true",
    "userdata-bbb_preferred_camera_profile": "low",
    "userdata-bbb_mirror_own_webcam": "true",
    "userdata-bbb_display_branding_area": "true",
    "userdata-bbb_ask_for_feedback_on_logout": "false",
    "userdata-bbb_hide_presentation_on_join": "false",
    "userdata-bbb_auto_swap_layout": "false",
    "userdata-bbb_client_title": "پارامیس LMS | کلاس آنلاین",
    "userdata-bbb_custom_style": PARAMIS_BBB_STYLE,
  };
}

export function buildBbbJoinSignature(params: {
  sessionId: string;
  meetingID: string;
  fullName: string;
  password: string;
  userID: string;
  role: "moderator" | "attendee";
  oneTimeToken: string;
  avatarURL?: string;
}): { joinUrl: string; externalUrl?: string; checksum: string; mode: BbbMode } {
  const signed = buildSignedBbbUrl("join", {
    meetingID: params.meetingID,
    fullName: params.fullName,
    password: params.password,
    role: params.role === "moderator" ? "MODERATOR" : "VIEWER",
    userID: params.userID,
    avatarURL: params.avatarURL,
    redirect: "true",
    ...paramisClientSettings(params.role),
  });

  return {
    joinUrl: `/classroom/${params.sessionId}?token=${encodeURIComponent(params.oneTimeToken)}`,
    externalUrl: signed.mode === "external_bbb" ? signed.url : undefined,
    checksum: signed.checksum,
    mode: signed.mode,
  };
}

/** Live health check: server reachable, version, secret valid, rooms & users right now. */
export async function checkBbbHealth(): Promise<{
  mode: BbbMode; reachable: boolean; secretValid: boolean; version?: string;
  activeMeetings: number; participants: number; latencyMs?: number; error?: string;
}> {
  if (!isExternalBbbConfigured()) {
    return { mode: "paramis_smart_room", reachable: false, secretValid: false, activeMeetings: 0, participants: 0 };
  }
  const started = Date.now();
  try {
    const root = await fetch(getBbbApiBase(), { signal: AbortSignal.timeout(15000), cache: "no-store" });
    const rootXml = await root.text();
    const latencyMs = Date.now() - started;
    const reachable = root.ok && readXmlTag(rootXml, "returncode") === "SUCCESS";
    const meetings = await callBbb("getMeetings", {});
    const counts = [...meetings.xml.matchAll(/<participantCount>(\d+)<\/participantCount>/g)].map((m) => Number(m[1]));
    return {
      mode: "external_bbb",
      reachable,
      secretValid: meetings.ok || readXmlTag(meetings.xml, "messageKey") === "noMeetings",
      version: readXmlTag(rootXml, "version"),
      activeMeetings: counts.length,
      participants: counts.reduce((a, b) => a + b, 0),
      latencyMs,
    };
  } catch (err) {
    return { mode: "external_bbb", reachable: false, secretValid: false, activeMeetings: 0, participants: 0, error: err instanceof Error ? err.message : "unreachable" };
  }
}
