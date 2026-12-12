"use client";

import { useCallback, useEffect, useState } from "react";

export interface DashboardSession {
  id: string;
  title: string;
  classTitle: string;
  instructorName: string | null;
  scheduledStartAt: string;
  durationMinutes: number;
  status: string;
  maxParticipants: number;
  totalParticipants: number;
  recordingEnabled: boolean;
}

export interface DashboardData {
  workspaceKind: "admin" | "instructor" | "student";
  role: string;
  kpis: {
    totalUsers: number;
    studentsCount: number;
    instructorsCount: number;
    coursesCount: number;
    classesCount: number;
    enrolledClassesCount: number;
    tenantLiveSessions: number;
    pendingToGrade: number;
    pendingStudentTasksCount: number;
    avgAttendance: number;
    avgScore: number | null;
    recordingsCount: number;
  };
  entitlements: {
    plan: { nameFa: string; code: string };
    usage: {
      usersCount: number;
      classesCount: number;
      liveRoomsCount: number;
      storageUsedMb: number;
      storageLimitMb: number;
    };
    limits: {
      maxUsers: number;
      maxClasses: number;
      maxConcurrentRooms: number;
      storageLimitGb: number;
    };
  };
  platformCapacity: {
    activeLiveRooms: number;
    maxConcurrentRooms: number;
    remainingRooms: number;
    totalCurrentParticipants: number;
    totalTheoreticalCapacity: number;
    bbbNodeStatus: string;
  };
  liveSessions: DashboardSession[];
  upcomingSessions: DashboardSession[];
  pendingStudentTasks: Array<{
    id: string;
    title: string;
    classTitle: string;
    dueAt: string;
    maxScore: number;
  }>;
  courses: Array<{
    id: string;
    title: string;
    code: string;
    coverImage: string;
    progressPercent: number;
    status: string;
  }>;
  recentRecordings: Array<{
    id: string;
    title: string;
    status: string;
    durationMinutes: number;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    pinned: boolean;
    createdAt: string;
  }>;
}

/**
 * Shared dashboard data loader — one request per dashboard mount,
 * with explicit loading / error / data states so every dashboard can
 * render honest skeletons and a real retry affordance.
 */
export function useDashboard(tenantId?: string) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  /** Imperative reload — safe to call from event handlers. */
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/reports/dashboard", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("دریافت اطلاعات داشبورد ناموفق بود");
      }
      const json = (await res.json()) as DashboardData;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Initial load. State is written only inside promise callbacks so the effect
   * body never sets state synchronously (react-hooks/set-state-in-effect).
   */
  useEffect(() => {
    let active = true;

    fetch("/api/v1/reports/dashboard", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("دریافت اطلاعات داشبورد ناموفق بود");
        return res.json();
      })
      .then((json: DashboardData) => {
        if (!active) return;
        setData(json);
        setError(null);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tenantId, reloadKey]);

  return { data, loading, error, retry: () => setReloadKey((k) => k + 1), refresh: load };
}

/** Sends a one-time signed Smart Join request and redirects to the classroom. */
export function useSmartJoin(onError: (msg: string) => void) {
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const join = async (sessionId: string) => {
    setJoiningId(sessionId);
    try {
      const res = await fetch(`/api/v1/sessions/${sessionId}/join`, { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        onError(payload.error ?? "خطا در ورود به کلاس آنلاین");
        return;
      }
      window.location.href = payload.joinUrl;
    } catch {
      onError("خطا در برقراری ارتباط با سرور");
    } finally {
      setJoiningId(null);
    }
  };

  return { join, joiningId };
}
