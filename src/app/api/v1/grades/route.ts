import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  assignments,
  attendanceRecords,
  classes,
  courses,
  enrollments,
  examAttempts,
  exams,
  submissions,
  users,
} from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { isAdminRole, isInstructorRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTenantAuth("assessments:read");
  if (!auth.ok) return auth.response;

  const { tenantId, user, activeMembership, activeTenant } = auth.ctx;
  const isStaff = isAdminRole(activeMembership.role) || isInstructorRole(activeMembership.role);

  const [enrRows, subRows, attRows, examRows] = await Promise.all([
    db
      .select({
        enrollmentId: enrollments.id,
        studentId: users.id,
        studentName: users.fullName,
        studentEmail: users.email,
        classId: classes.id,
        classTitle: classes.title,
        classCode: classes.code,
        courseTitle: courses.title,
        termName: classes.termName,
      })
      .from(enrollments)
      .innerJoin(users, eq(enrollments.userId, users.id))
      .innerJoin(classes, eq(enrollments.classId, classes.id))
      .innerJoin(courses, eq(classes.courseId, courses.id))
      .where(
        isStaff
          ? and(eq(enrollments.tenantId, tenantId), eq(enrollments.role, "student"))
          : and(eq(enrollments.tenantId, tenantId), eq(enrollments.userId, user.id))
      ),
    db
      .select({
        studentId: submissions.studentId,
        classId: assignments.classId,
        assignmentTitle: assignments.title,
        score: submissions.score,
        maxScore: assignments.maxScore,
        feedback: submissions.feedback,
      })
      .from(submissions)
      .innerJoin(assignments, eq(submissions.assignmentId, assignments.id))
      .where(eq(submissions.tenantId, tenantId)),
    db
      .select({
        studentId: attendanceRecords.userId,
        classId: attendanceRecords.classId,
        attendancePercent: attendanceRecords.attendancePercent,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.tenantId, tenantId)),
    db
      .select({
        studentId: examAttempts.studentId,
        classId: exams.classId,
        examTitle: exams.title,
        score: examAttempts.score,
        maxScore: exams.maxScore,
      })
      .from(examAttempts)
      .innerJoin(exams, eq(examAttempts.examId, exams.id))
      .where(eq(examAttempts.tenantId, tenantId)),
  ]);

  const minAttendance = activeTenant.policiesJson?.minAttendancePercent ?? 75;

  const gradebook = enrRows.map((enr) => {
    const sSubs = subRows.filter(
      (s) => s.studentId === enr.studentId && s.classId === enr.classId && s.score !== null
    );
    const sExams = examRows.filter(
      (e) => e.studentId === enr.studentId && e.classId === enr.classId && e.score !== null
    );
    const sAtts = attRows.filter((a) => a.studentId === enr.studentId && a.classId === enr.classId);

    const assignmentAvg20 =
      sSubs.length > 0
        ? sSubs.reduce((acc, s) => acc + ((s.score ?? 0) / Math.max(1, s.maxScore)) * 20, 0) /
          sSubs.length
        : null;

    const examAvg20 =
      sExams.length > 0
        ? sExams.reduce((acc, e) => acc + ((e.score ?? 0) / Math.max(1, e.maxScore)) * 20, 0) /
          sExams.length
        : null;

    const attendanceAvgPercent =
      sAtts.length > 0
        ? Math.round(
            sAtts.reduce((acc, a) => acc + (a.status === "excused" ? 100 : a.attendancePercent), 0) /
              sAtts.length
          )
        : 100;

    // Weighted grade: Assignments 35%, Exams 45%, Attendance 20%
    let finalScore: number | null = null;
    const attendanceScore20 = (attendanceAvgPercent / 100) * 20;
    if (assignmentAvg20 !== null && examAvg20 !== null) {
      finalScore = assignmentAvg20 * 0.35 + examAvg20 * 0.45 + attendanceScore20 * 0.2;
    } else if (assignmentAvg20 !== null) {
      finalScore = assignmentAvg20 * 0.75 + attendanceScore20 * 0.25;
    } else if (examAvg20 !== null) {
      finalScore = examAvg20 * 0.75 + attendanceScore20 * 0.25;
    }

    const roundedFinal = finalScore !== null ? Math.round(finalScore * 100) / 100 : null;
    const certificateEligible =
      roundedFinal !== null && roundedFinal >= 12 && attendanceAvgPercent >= minAttendance;

    return {
      ...enr,
      assignmentAvg20: assignmentAvg20 !== null ? Math.round(assignmentAvg20 * 10) / 10 : null,
      examAvg20: examAvg20 !== null ? Math.round(examAvg20 * 10) / 10 : null,
      attendanceAvgPercent,
      finalScore: roundedFinal,
      certificateEligible,
      items: [
        ...sSubs.map((s) => ({
          kind: "تکلیف",
          title: s.assignmentTitle,
          score: s.score,
          maxScore: s.maxScore,
          feedback: s.feedback,
        })),
        ...sExams.map((e) => ({
          kind: "آزمون",
          title: e.examTitle,
          score: e.score,
          maxScore: e.maxScore,
          feedback: "",
        })),
      ],
    };
  });

  return NextResponse.json({
    gradebook,
    tenantName: activeTenant.name,
    minAttendancePercent: minAttendance,
  });
}
