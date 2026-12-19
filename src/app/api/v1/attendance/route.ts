import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendanceRecords, classes, classSessions, users } from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { ATTENDANCE_STATUS_META, csvEscape } from "@/lib/format";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireTenantAuth("attendance:read");
  if (!auth.ok) return auth.response;

  const { tenantId, user, activeMembership } = auth.ctx;
  const isStaff = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);
  const format = new URL(req.url).searchParams.get("format");

  const rows = await db
    .select({
      id: attendanceRecords.id,
      sessionId: attendanceRecords.sessionId,
      sessionTitle: classSessions.title,
      sessionDuration: classSessions.durationMinutes,
      classId: attendanceRecords.classId,
      classTitle: classes.title,
      userId: users.id,
      studentName: users.fullName,
      studentEmail: users.email,
      status: attendanceRecords.status,
      firstJoinAt: attendanceRecords.firstJoinAt,
      lastLeaveAt: attendanceRecords.lastLeaveAt,
      totalMinutes: attendanceRecords.totalMinutes,
      attendancePercent: attendanceRecords.attendancePercent,
      joinCount: attendanceRecords.joinCount,
      isCurrentlyInRoom: attendanceRecords.isCurrentlyInRoom,
      lateMinutes: attendanceRecords.lateMinutes,
      absenceReason: attendanceRecords.absenceReason,
      chatCount: attendanceRecords.chatCount,
      talkSeconds: attendanceRecords.talkSeconds,
      raiseHandCount: attendanceRecords.raiseHandCount,
      pollVotes: attendanceRecords.pollVotes,
      participationScore: attendanceRecords.participationScore,
      source: attendanceRecords.source,
      updatedAt: attendanceRecords.updatedAt,
    })
    .from(attendanceRecords)
    .innerJoin(classSessions, eq(attendanceRecords.sessionId, classSessions.id))
    .innerJoin(classes, eq(attendanceRecords.classId, classes.id))
    .innerJoin(users, eq(attendanceRecords.userId, users.id))
    .where(
      isStaff
        ? eq(attendanceRecords.tenantId, tenantId)
        : and(eq(attendanceRecords.tenantId, tenantId), eq(attendanceRecords.userId, user.id))
    )
    .orderBy(desc(attendanceRecords.updatedAt));

  if (format === "csv") {
    const header = [
      "دانشجو",
      "کلاس",
      "جلسه",
      "وضعیت",
      "مدت حضور (دقیقه)",
      "درصد حضور",
      "تأخیر (دقیقه)",
      "تعداد اتصال",
      "پیام چت",
      "زمان صحبت (ثانیه)",
      "دست‌بالا",
      "رأی نظرسنجی",
      "نمره مشارکت",
      "توضیحات / علت غیبت",
    ]
      .map(csvEscape)
      .join(",");

    const lines = rows.map((r) =>
      [
        r.studentName,
        r.classTitle,
        r.sessionTitle,
        ATTENDANCE_STATUS_META[r.status]?.label ?? r.status,
        r.totalMinutes,
        `${r.attendancePercent}%`,
        r.lateMinutes,
        r.joinCount,
        r.chatCount,
        r.talkSeconds,
        r.raiseHandCount,
        r.pollVotes,
        r.participationScore,
        r.absenceReason,
      ]
        .map(csvEscape)
        .join(",")
    );

    const csv = "\uFEFF" + [header, ...lines].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="attendance-${auth.ctx.activeTenant.slug}.csv"`,
      },
    });
  }

  return NextResponse.json({ records: rows });
}
