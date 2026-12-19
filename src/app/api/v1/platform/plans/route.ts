import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { getClientIp, requirePlatformAuth, writeAuditLog } from "@/lib/auth";
import { planFieldsSchema } from "@/lib/plan-schema";

const createSchema = planFieldsSchema.extend({
  code: z.string().trim().regex(/^[a-z][a-z0-9_-]{1,30}$/, "کد پلن فقط حروف کوچک انگلیسی، عدد و خط تیره باشد."),
  nameFa: z.string().trim().min(2).max(60),
});

/** Create a new subscription plan. */
export async function POST(req: NextRequest) {
  const auth = await requirePlatformAuth(["super_admin", "billing_admin"]);
  if (!auth.ok) return auth.response;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: friendlyZodError(parsed.error, "اطلاعات پلن کامل نیست.") }, { status: 400 });
  const d = parsed.data;
  try {
    const [created] = await db
      .insert(plans)
      .values({
        ...d,
        subtitleFa: d.subtitleFa ?? "",
        descriptionFa: d.descriptionFa ?? "",
      })
      .returning();
    await writeAuditLog({
      tenantId: null,
      actorUserId: auth.ctx.user.id,
      actorName: auth.ctx.user.fullName,
      scope: "platform",
      action: "plan.created",
      resourceType: "plan",
      resourceId: created.id,
      details: { code: created.code },
      ipAddress: getClientIp(req),
    });
    return NextResponse.json({ ok: true, plan: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "پلنی با این کد از قبل وجود دارد." }, { status: 409 });
  }
}
