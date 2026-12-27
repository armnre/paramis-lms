import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { classes, classSessions, courses, enrollments, recordings } from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";
import { isRecordingFeatureEnabled } from "@/lib/features";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("recordings:read");
  if (!auth.ok) return auth.response;

  if (!isRecordingFeatureEnabled()) {
    return NextResponse.json({ recordings: [], recordingEnabled: false });
  }

  const { tenantId, user, activeMembership } = auth.ctx;
  const isStaff = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);

  let enrolledIds: string[] = [];
  if (!isStaff) {
    const enr = await db
      .select({ classId: enrollments.classId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.tenantId, tenantId),
          eq(enrollments.userId, user.id),
          eq(enrollments.status, "active")
        )
      );
    enrolledIds = enr.map((e) => e.classId);
    if (enrolledIds.length === 0) {
      return NextResponse.json({ recordings: [] });
    }
  }

  const rows = await db
    .select({
      id: recordings.id,
      sessionId: recordings.sessionId,
      classId: recordings.classId,
      classTitle: classes.title,
      courseTitle: courses.title,
      sessionTitle: classSessions.title,
      bbbRecordId: recordings.bbbRecordId,
      title: recordings.title,
      status: recordings.status,
      durationMinutes: recordings.durationMinutes,
      sizeMb: recordings.sizeMb,
      playbackFormat: recordings.playbackFormat,
      retryCount: recordings.retryCount,
      published: recordings.published,
      summaryText: recordings.summaryText,
      playbackUrl: recordings.playbackUrl,
      createdAt: recordings.createdAt,
      updatedAt: recordings.updatedAt,
    })
    .from(recordings)
    .innerJoin(classes, eq(recordings.classId, classes.id))
    .innerJoin(courses, eq(classes.courseId, courses.id))
    .innerJoin(classSessions, eq(recordings.sessionId, classSessions.id))
    .where(
      isStaff
        ? eq(recordings.tenantId, tenantId)
        : and(
            eq(recordings.tenantId, tenantId),
            eq(recordings.published, true),
            inArray(recordings.classId, enrolledIds)
          )
    )
    .orderBy(desc(recordings.createdAt));

  return NextResponse.json({ recordings: rows, recordingEnabled: true });
}
