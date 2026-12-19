import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { memberships, notifications, users } from "@/db/schema";
import {
  generateTemporaryPassword,
  getClientIp,
  hashPassword,
  requireTenantAuth,
  writeAuditLog,
} from "@/lib/auth";
import { checkCanAddUsers } from "@/lib/entitlements";
import { csvEscape, TENANT_ROLE_LABELS } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireTenantAuth("users:read");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const roleFilter = searchParams.get("role")?.trim();
  const q = searchParams.get("q")?.trim().toLowerCase();
  const format = searchParams.get("format");

  const rows = await db
    .select({
      membershipId: memberships.id,
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      education: users.education,
      role: memberships.role,
      status: memberships.status,
      joinedAt: memberships.joinedAt,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(eq(memberships.tenantId, auth.ctx.tenantId))
    .orderBy(desc(memberships.joinedAt));

  const filtered = rows.filter((r) => {
    if (roleFilter && roleFilter !== "all" && r.role !== roleFilter) return false;
    if (q) {
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.phone ?? "").includes(q)
      );
    }
    return true;
  });

  if (format === "csv") {
    const header = ["نام و نام خانوادگی", "ایمیل", "شماره موبایل", "نقش", "وضعیت"].map(csvEscape).join(",");
    const lines = filtered.map((r) =>
      [
        r.fullName,
        r.email,
        r.phone ?? "",
        TENANT_ROLE_LABELS[r.role] ?? r.role,
        r.status === "active" ? "فعال" : "تعلیق‌شده",
      ]
        .map(csvEscape)
        .join(",")
    );
    const csv = "\uFEFF" + [header, ...lines].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="users-${auth.ctx.activeTenant.slug}.csv"`,
      },
    });
  }

  return NextResponse.json({ users: filtered, total: filtered.length });
}

const allowedRoleEnum = z.enum([
  "org_admin",
  "academic_manager",
  "instructor",
  "teaching_assistant",
  "student",
  "guest",
]);

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(25).optional().default(""),
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
    .max(128)
    .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), "رمز عبور باید ترکیبی از حروف انگلیسی و عدد باشد.")
    .optional(),
  role: allowedRoleEnum.default("student"),
  education: z.string().trim().max(200).optional().default(""),
});

const bulkSchema = z.object({
  bulk: z.array(createUserSchema).min(1).max(50),
});

export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("users:manage");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const isBulk = body && Array.isArray(body.bulk);

  const items: Array<z.infer<typeof createUserSchema>> = [];
  if (isBulk) {
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: friendlyZodError(parsed.error, "فرمت ورود گروهی کاربران نامعتبر است.") }, { status: 400 });
    }
    items.push(...parsed.data.bulk);
  } else {
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: friendlyZodError(parsed.error, "اطلاعات کاربر نامعتبر است.") },
        { status: 400 }
      );
    }
    items.push(parsed.data);
  }

  const quota = await checkCanAddUsers(auth.ctx.tenantId, items.length);
  if (!quota.ok) {
    return NextResponse.json({ error: quota.error }, { status: 409 });
  }

  const createdList: Array<{ userId: string; email: string; fullName: string; role: string }> = [];
  // Temporary passwords are returned ONCE to the admin for newly created accounts
  // that were not given an explicit password. They are never logged.
  const temporaryPasswords: Record<string, string> = {};

  for (const item of items) {
    let [existingUser] = await db.select().from(users).where(eq(users.email, item.email)).limit(1);

    if (!existingUser) {
      // No shared default password: generate a one-time temporary password when none is supplied.
      const generated = item.password ? null : generateTemporaryPassword();
      const pwHash = await hashPassword(item.password ?? generated!);
      if (generated) temporaryPasswords[item.email] = generated;
      const [inserted] = await db
        .insert(users)
        .values({
          email: item.email,
          phone: item.phone || null,
          passwordHash: pwHash,
          fullName: item.fullName,
          education: item.education,
          platformRole: "none",
        })
        .returning();
      existingUser = inserted;
    }

    // Check if already a member of this tenant
    const [existingMembership] = await db
      .select()
      .from(memberships)
      .where(
        and(eq(memberships.tenantId, auth.ctx.tenantId), eq(memberships.userId, existingUser.id))
      )
      .limit(1);

    if (!existingMembership) {
      await db.insert(memberships).values({
        tenantId: auth.ctx.tenantId,
        userId: existingUser.id,
        role: item.role,
        status: "active",
      });

      await db.insert(notifications).values({
        tenantId: auth.ctx.tenantId,
        userId: existingUser.id,
        title: `دعوت به سازمان ${auth.ctx.activeTenant.name}`,
        body: `شما با نقش «${TENANT_ROLE_LABELS[item.role] ?? item.role}» به فضای آموزشی ${auth.ctx.activeTenant.name} اضافه شدید.`,
        category: "system",
        linkUrl: "/app",
      });

      createdList.push({
        userId: existingUser.id,
        email: existingUser.email,
        fullName: existingUser.fullName,
        role: item.role,
      });
    } else if (!isBulk) {
      return NextResponse.json(
        { error: "این کاربر در حال حاضر عضو این سازمان است." },
        { status: 409 }
      );
    }
  }

  await writeAuditLog({
    tenantId: auth.ctx.tenantId,
    actorUserId: auth.ctx.user.id,
    actorName: auth.ctx.user.fullName,
    scope: "tenant",
    action: isBulk ? "users.bulk_imported" : "user.invited",
    resourceType: "membership",
    details: { count: createdList.length, emails: createdList.map((c) => c.email) },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json(
    {
      ok: true,
      created: createdList,
      count: createdList.length,
      temporaryPasswords: Object.keys(temporaryPasswords).length ? temporaryPasswords : undefined,
    },
    { status: 201 }
  );
}
