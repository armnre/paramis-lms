import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classSessions } from "@/db/schema";
import { isValidUuid, requireTenantAuth } from "@/lib/auth";
import { acquireSchedulerLock, getPlatformCapacityConfig } from "@/lib/entitlements";

const schema = z.object({
  targetSimulated: z.number().int().min(0).max(100).optional(),
  delta: z.number().int().min(-50).max(50).optional(),
});

/**
 * Allows instructors and admins to verify the 50-participant per-room capacity guard
 * on an active live session.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_LOAD_SIMULATION !== "true") {
    return NextResponse.json({ error: "این ابزار فقط در محیط آزمایشی فعال است." }, { status: 404 });
  }
  // Simulation tooling is disabled in production unless explicitly enabled.
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_SIMULATION !== "true") {
    return NextResponse.json(
      { error: "ابزار شبیه‌سازی بار در محیط تولید غیرفعال است." },
      { status: 403 }
    );
  }
  const auth = await requireTenantAuth("sessions:moderate");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "شناسه جلسه نامعتبر است." }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "مقدار شبیه‌سازی نامعتبر است." }, { status: 400 });
  }

  const capConfig = await getPlatformCapacityConfig();

  const result = await db.transaction(async (tx) => {
    await acquireSchedulerLock(tx);

    const [session] = await tx
      .select()
      .from(classSessions)
      .where(and(eq(classSessions.id, id), eq(classSessions.tenantId, auth.ctx.tenantId)))
      .limit(1);

    if (!session) return { ok: false as const, status: 404, error: "جلسه یافت نشد." };
    if (session.status !== "live") {
      return { ok: false as const, status: 400, error: "تست ظرفیت فقط روی جلسات زنده قابل اجراست." };
    }

    const maxAllowed = Math.min(session.maxParticipants, capConfig.maxParticipantsPerRoom);
    const desiredSimulated =
      parsed.data.targetSimulated !== undefined
        ? parsed.data.targetSimulated
        : Math.max(0, session.simulatedParticipants + (parsed.data.delta ?? 5));

    const totalDesired = session.currentParticipants + desiredSimulated;
    if (totalDesired > maxAllowed) {
      return {
        ok: false as const,
        status: 409,
        error: `محدودیت ظرفیت جلسه فعال شد: حداکثر ${maxAllowed} شرکت‌کننده هم‌زمان مجاز است (درخواست: ${totalDesired} نفر).`,
      };
    }

    const nextPeak = Math.max(session.peakParticipants, totalDesired);
    await tx
      .update(classSessions)
      .set({
        simulatedParticipants: desiredSimulated,
        peakParticipants: nextPeak,
      })
      .where(eq(classSessions.id, session.id));

    return {
      ok: true as const,
      totalParticipants: totalDesired,
      simulatedParticipants: desiredSimulated,
      maxParticipants: maxAllowed,
    };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
