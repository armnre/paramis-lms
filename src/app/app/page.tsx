"use client";

import React from "react";
import { useWorkspace } from "@/components/AppShell";
import { ErrorState, LoadingGrid } from "@/components/ui";
import { getWorkspaceKind } from "@/lib/rbac";
import { StudentDashboard } from "@/components/dashboards/StudentDashboard";
import { InstructorDashboard } from "@/components/dashboards/InstructorDashboard";
import { AdminDashboard } from "@/components/dashboards/AdminDashboard";
import { GreetingHero } from "@/components/dashboards/GreetingHero";

/**
 * Role-dispatched dashboard.
 * Each role gets a genuinely distinct experience rather than one page
 * with reordered blocks: the student dashboard is action-first (join class,
 * pending work, progress), the instructor dashboard is teaching-ops-first
 * (start session, grade, roster), and the admin dashboard is
 * organization-first (users, quotas, capacity, reporting).
 */
export default function DashboardPage() {
  const { me, loading } = useWorkspace();

  if (loading || !me) {
    return <LoadingGrid count={4} />;
  }

  const role = me.activeMembership?.role ?? "student";
  const kind = getWorkspaceKind(role);

  if (kind === "admin" && !me.activeTenant) {
    return <ErrorState title="سازمان فعالی یافت نشد" description="برای مشاهده داشبورد، ابتدا یک سازمان فعال انتخاب کنید." />;
  }

  return (
    <>
      <GreetingHero name={me.user.fullName} tenantName={me.activeTenant?.name} />
      {kind === "student" ? <StudentDashboard /> : kind === "instructor" ? <InstructorDashboard /> : <AdminDashboard />}
    </>
  );
}
