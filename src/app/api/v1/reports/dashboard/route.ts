import { NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  announcements,
  assignments,
  attendanceRecords,
  classes,
  classSessions,
  courses,
  enrollments,
  examAttempts,
  memberships,
  recordings,
  submissions,
  users,
} from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { getPlatformCapacitySnapshot, getTenantEntitlements } from "@/lib/entitlements";
import { getWorkspaceKind } from "@/lib/rbac";
import { isRecordingFeatureEnabled } from "@/lib/features";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth();
  if (!auth.ok) return auth.response;

  const { tenantId, user, activeMembership } = auth.ctx;
  const kind = getWorkspaceKind(activeMembership.role);

  const [entitlements, capacity, recentAnnouncements] = await Promise.all([
    getTenantEntitlements(tenantId),
    getPlatformCapacitySnapshot(),
    db
      .select({
        id: announcements.id,
        title: announcements.title,
        body: announcements.body,
        pinned: announcements.pinned,
        createdAt: announcements.createdAt,
      })
      .from(announcements)
      .where(eq(announcements.tenantId, tenantId))
      .orderBy(desc(announcements.pinned), desc(announcements.createdAt))
      .limit(3),
  ]);

  let enrolledClassIds: string[] = [];
  if (kind === "student") {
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
    enrolledClassIds = enr.map((e) => e.classId);
  }

  const sessionsList =
    kind === "student" && enrolledClassIds.length === 0
      ? []
      : await db
          .select({
            id: classSessions.id,
            title: classSessions.title,
            classTitle: classes.title,
            instructorName: users.fullName,
            scheduledStartAt: classSessions.scheduledStartAt,
            durationMinutes: classSessions.durationMinutes,
            status: classSessions.status,
            currentParticipants: classSessions.currentParticipants,
            simulatedParticipants: classSessions.simulatedParticipants,
            maxParticipants: classSessions.maxParticipants,
            recordingEnabled: classSessions.recordingEnabled,
          })
          .from(classSessions)
          .innerJoin(classes, eq(classSessions.classId, classes.id))
          .leftJoin(users, eq(classSessions.instructorId, users.id))
          .where(
            kind === "student"
              ? and(
                  eq(classSessions.tenantId, tenantId),
                  inArray(classSessions.classId, enrolledClassIds)
                )
              : eq(classSessions.tenantId, tenantId)
          )
          .orderBy(desc(classSessions.scheduledStartAt))
          .limit(8);

  const courseRows = await db
    .select({
      id: courses.id,
      title: courses.title,
      code: courses.code,
      coverImage: courses.coverImage,
      progressPercent: courses.progressPercent,
      status: courses.status,
    })
    .from(courses)
    .where(and(eq(courses.tenantId, tenantId), isNull(courses.deletedAt)))
    .limit(6);

  const recordingOn = isRecordingFeatureEnabled();
  const [memberRows, allAssignments, allSubmissions, allAttendance, allAttempts, recRows] =
    await Promise.all([
      db
        .select({ role: memberships.role })
        .from(memberships)
        .where(and(eq(memberships.tenantId, tenantId), eq(memberships.status, "active"))),
      kind === "student" && enrolledClassIds.length === 0
        ? Promise.resolve([])
        : db
            .select({
              id: assignments.id,
              title: assignments.title,
              dueAt: assignments.dueAt,
              maxScore: assignments.maxScore,
              classTitle: classes.title,
            })
            .from(assignments)
            .innerJoin(classes, eq(assignments.classId, classes.id))
            .where(
              kind === "student"
                ? and(
                    eq(assignments.tenantId, tenantId),
                    inArray(assignments.classId, enrolledClassIds)
                  )
                : eq(assignments.tenantId, tenantId)
            )
            .orderBy(desc(assignments.dueAt))
            .limit(8),
      db
        .select({
          id: submissions.id,
          assignmentId: submissions.assignmentId,
          studentId: submissions.studentId,
          status: submissions.status,
          score: submissions.score,
        })
        .from(submissions)
        .where(eq(submissions.tenantId, tenantId)),
      db
        .select({
          userId: attendanceRecords.userId,
          attendancePercent: attendanceRecords.attendancePercent,
          status: attendanceRecords.status,
        })
        .from(attendanceRecords)
        .where(eq(attendanceRecords.tenantId, tenantId)),
      db
        .select({
          studentId: examAttempts.studentId,
          score: examAttempts.score,
        })
        .from(examAttempts)
        .where(eq(examAttempts.tenantId, tenantId)),
      recordingOn
        ? db
            .select({
              id: recordings.id,
              title: recordings.title,
              status: recordings.status,
              durationMinutes: recordings.durationMinutes,
            })
            .from(recordings)
            .where(eq(recordings.tenantId, tenantId))
            .limit(4)
        : Promise.resolve([]),
    ]);

  const roleCounts = {
    students: memberRows.filter((m) => m.role === "student").length,
    instructors: memberRows.filter((m) => m.role === "instructor" || m.role === "teaching_assistant").length,
    admins: memberRows.filter((m) =>
      ["org_owner", "org_admin", "academic_manager"].includes(m.role)
    ).length,
  };

  const pendingToGrade = allSubmissions.filter((s) => s.status !== "graded").length;
  const mySubmissions = allSubmissions.filter((s) => s.studentId === user.id);
  const mySubmittedIds = new Set(mySubmissions.map((s) => s.assignmentId));
  const pendingStudentTasks = allAssignments.filter((a) => !mySubmittedIds.has(a.id));

  const relevantAtt =
    kind === "student" ? allAttendance.filter((a) => a.userId === user.id) : allAttendance;
  const avgAttendance =
    relevantAtt.length > 0
      ? Math.round(
          relevantAtt.reduce((acc, a) => acc + (a.status === "excused" ? 100 : a.attendancePercent), 0) /
            relevantAtt.length
        )
      : 100;

  const relevantScores = [
    ...(kind === "student" ? mySubmissions : allSubmissions)
      .filter((s) => s.score !== null)
      .map((s) => Number(s.score)),
    ...(kind === "student"
      ? allAttempts.filter((a) => a.studentId === user.id)
      : allAttempts
    )
      .filter((a) => a.score !== null)
      .map((a) => Number(a.score)),
  ];

  const avgScore =
    relevantScores.length > 0
      ? Math.round((relevantScores.reduce((a, b) => a + b, 0) / relevantScores.length) * 10) / 10
      : null;

  const liveSessions = sessionsList.filter((s) => s.status === "live");
  const upcomingSessions = sessionsList.filter((s) => s.status === "scheduled");

  return NextResponse.json({
    workspaceKind: kind,
    role: activeMembership.role,
    kpis: {
      totalUsers: entitlements.usage.usersCount,
      studentsCount: roleCounts.students,
      instructorsCount: roleCounts.instructors,
      coursesCount: entitlements.usage.coursesCount,
      classesCount: entitlements.usage.classesCount,
      enrolledClassesCount: enrolledClassIds.length,
      tenantLiveSessions: liveSessions.length,
      pendingToGrade,
      pendingStudentTasksCount: pendingStudentTasks.length,
      avgAttendance,
      avgScore,
      recordingsCount: entitlements.usage.recordingsCount,
    },
    entitlements,
    platformCapacity: {
      activeLiveRooms: capacity.activeLiveRooms,
      maxConcurrentRooms: capacity.config.maxConcurrentRooms,
      remainingRooms: capacity.remainingRooms,
      totalCurrentParticipants: capacity.totalCurrentParticipants,
      totalTheoreticalCapacity: capacity.totalTheoreticalCapacity,
      bbbNodeStatus: capacity.config.bbbNodeStatus,
    },
    liveSessions: liveSessions.map((s) => ({
      ...s,
      totalParticipants: s.currentParticipants + s.simulatedParticipants,
    })),
    upcomingSessions,
    pendingStudentTasks,
    courses: courseRows,
    recentRecordings: recordingOn ? recRows : [],
    announcements: recentAnnouncements,
  });
}
