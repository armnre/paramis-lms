import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { classSessions, classes, sessionGuests, tenants, users } from "@/db/schema";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { buildBbbJoinSignature } from "@/lib/bbb";
import { validateGuestAnswers } from "@/lib/guest-access";

export const dynamic = "force-dynamic";

async function loadByCode(code: string) {
  if (!/^[a-z0-9]{6,16}$/.test(code)) return null;
  const [row] = await db
    .select({
      session: classSessions,
      classTitle: classes.title,
      instructorName: users.fullName,
      tenantName: tenants.name,
      tenantSlug: tenants.slug,
      tenantLogo: tenants.logoUrl,
      brandColor: tenants.brandColor,
      tenantStatus: tenants.status,
      branding: tenants.brandingJson,
    })
    .from(classSessions)
    .innerJoin(classes, eq(classSessions.classId, classes.id))
    .innerJoin(tenants, eq(classSessions.tenantId, tenants.id))
    .leftJoin(users, eq(classSessions.instructorId, users.id))
    .where(eq(classSessions.publicCode, code))
    .limit(1);
  if (!row || row.session.accessMode === "enrolled" || row.tenantStatus === "suspended") return null;
  return row;
}

/** Public info for the guest join page (no secrets). */
export async function GET(_req: NextRequest, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const row = await loadByCode(code);
  if (!row) return NextResponse.json({ error: "این لینک کلاس معتبر نیست یا غیرفعال شده است." }, { status: 404 });
  const s = row.session;
  return NextResponse.json({
    title: s.title,
    description: s.description,
    classTitle: row.classTitle,
    instructorName: row.instructorName,
    scheduledStartAt: s.scheduledStartAt,
    durationMinutes: s.durationMinutes,
    status: s.status,
    guestFields: s.guestFields,
    needsPasscode: Boolean(s.guestPasscode),
    tenant: {
      name: row.tenantName,
      slug: row.tenantSlug,
      logoUrl: row.tenantLogo,
      brandColor: row.brandColor,
      welcomeMessage: row.branding?.welcomeMessage ?? "",
      showPoweredBy: row.branding?.showPoweredBy !== false,
    },
  });
}

const joinSchema = z.object({
  fullName: z.string().trim().min(3, "نام و نام خانوادگی را کامل وارد کنید.").max(80),
  answers: z.record(z.string(), z.string()).default({}),
  passcode: z.string().trim().max(32).optional().default(""),
});

/** Register a guest and return the live-room URL. */
export async function POST(req: NextRequest, context: { params: Promise<{ code: string }> }) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`guest-join:${ip}`, 12, 60_000)) {
    return NextResponse.json({ error: "تعداد تلاش‌ها زیاد است؛ یک دقیقه دیگر دوباره امتحان کنید." }, { status: 429 });
  }
  const { code } = await context.params;
  const row = await loadByCode(code);
  if (!row) return NextResponse.json({ error: "این لینک کلاس معتبر نیست." }, { status: 404 });
  const s = row.session;

  const parsed = joinSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات نامعتبر است.") }, { status: 400 });
  const d = parsed.data;

  if (s.guestPasscode && d.passcode !== s.guestPasscode) {
    return NextResponse.json({ error: "رمز ورود کلاس اشتباه است." }, { status: 403 });
  }
  const invalid = validateGuestAnswers(s.guestFields ?? [], d.answers);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });

  if (s.status !== "live") {
    return NextResponse.json(
      {
        error: s.status === "ended" ? "این کلاس به پایان رسیده است." : "کلاس هنوز شروع نشده؛ این صفحه خودکار منتظر شروع می‌ماند.",
        status: s.status,
      },
      { status: 409 }
    );
  }
  if (s.currentParticipants + s.simulatedParticipants >= s.maxParticipants) {
    return NextResponse.json({ error: "ظرفیت کلاس تکمیل است." }, { status: 409 });
  }

  const answers = Object.fromEntries((s.guestFields ?? []).map((f) => [f.key, (d.answers[f.key] ?? "").trim()]));
  const [guest] = await db
    .insert(sessionGuests)
    .values({ tenantId: s.tenantId, sessionId: s.id, fullName: d.fullName, dataJson: answers, ipAddress: ip })
    .returning({ id: sessionGuests.id });

  const signed = buildBbbJoinSignature({
    sessionId: s.id,
    meetingID: s.bbbMeetingId,
    fullName: `${d.fullName} (مهمان)`,
    password: s.bbbAttendeeSecret,
    userID: `guest-${guest.id}`,
    role: "attendee",
    oneTimeToken: "guest",
  });
  if (!signed.externalUrl) {
    return NextResponse.json({ error: "سرور کلاس آنلاین هنوز برای ورود مهمان پیکربندی نشده است." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, joinUrl: signed.externalUrl });
}
