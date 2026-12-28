"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  CheckSquare,
  ChevronDown,
  CreditCard,
  FileText,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { ParamisLogo } from "./ParamisLogo";
import { NotificationBell } from "./NotificationBell";
import { CommandPalette } from "./CommandPalette";
import { ThemeToggle } from "./ThemeToggle";
import { Avatar, IconButton, SearchField } from "./ui";
import { cn, formatNumber, TENANT_ROLE_LABELS } from "@/lib/format";
import { getWorkspaceKind, hasPermission, isPlatformAdmin } from "@/lib/rbac";

export interface MePayload {
  sessionId: string;
  user: {
    id: string;
    email: string;
    phone: string | null;
    fullName: string;
    bio: string;
    education: string;
    platformRole: string;
  };
  memberships: Array<{
    membershipId: string;
    tenantId: string;
    slug: string;
    name: string;
    brandColor: string;
    status: string;
    role: string;
    customPermissions: string[];
    planCode: string;
    planNameFa: string;
  }>;
  activeTenant: {
    id: string;
    slug: string;
    name: string;
    description: string;
    brandColor: string;
    logoUrl: string | null;
    customDomain: string | null;
    timezone: string;
    status: string;
    subscriptionStatus: string;
    billingCycle: string;
    subscriptionEndsAt: string | null;
    storageUsedMb: number;
    policiesJson: {
      minAttendancePercent: number;
      lateThresholdMinutes: number;
      allowAssignmentResubmission: boolean;
      defaultRecordingEnabled: boolean;
      waitingRoomDefault: boolean;
      allowStudentDownload: boolean;
    };
    brandingJson?: import("@/db/schema").TenantBranding;
    plan: {
      id: string;
      code: string;
      nameFa: string;
      maxUsers: number;
      maxClasses: number;
      maxConcurrentRooms: number;
      storageLimitGb: number;
      recordingEnabled: boolean;
      customBranding: boolean;
      customDomain: boolean;
      aiGatewayEnabled: boolean;
    };
  } | null;
  activeMembership: {
    membershipId: string;
    tenantId: string;
    slug: string;
    name: string;
    brandColor: string;
    role: string;
    customPermissions: string[];
    planCode: string;
    planNameFa: string;
  } | null;
  unreadNotifications: number;
  features?: { recording: boolean };
  activeSessions: Array<{
    id: string;
    ipAddress: string;
    userAgent: string;
    createdAt: string;
    expiresAt: string;
    isCurrent: boolean;
  }>;
  platformCapacity: {
    activeLiveRooms: number;
    maxConcurrentRooms: number;
    remainingRooms: number;
    totalCurrentParticipants: number;
    totalTheoreticalCapacity: number;
    bbbNodeStatus: string;
  };
}

interface WorkspaceContextValue {
  me: MePayload | null;
  loading: boolean;
  refreshMe: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  me: null,
  loading: true,
  refreshMe: async () => {},
  switchTenant: async () => {},
});

export function useWorkspace() {
  return useContext(WorkspaceContext);
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  show: boolean;
  badge?: string;
  search?: string;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

/** Builds role-aware navigation groups. Plain function (no hooks) so it can be
 *  called safely after conditional early-returns. */
function buildNavGroups(
  me: MePayload,
  kind: "admin" | "instructor" | "student",
  role: string,
  customPerms: string[]
): NavGroup[] {
  {
    const items: NavItem[] = [
      {
        href: "/app",
        label: kind === "student" ? "داشبورد من" : kind === "instructor" ? "داشبورد تدریس" : "نمای کلی سازمان",
        icon: LayoutDashboard,
        show: true,
        search: "dashboard home خانه",
      },
      {
        href: "/app/courses",
        label: kind === "admin" ? "دوره‌های آموزشی" : "دوره‌های من",
        icon: BookOpen,
        show: hasPermission(role, "courses:read", customPerms),
        search: "course دوره",
      },
      {
        href: "/app/classes",
        label: kind === "admin" ? "کلاس‌های اجرایی" : "کلاس‌های من",
        icon: GraduationCap,
        show: hasPermission(role, "classes:read", customPerms),
        search: "class کلاس",
      },
      {
        href: "/app/sessions",
        label: "کلاس‌های آنلاین",
        icon: Radio,
        show: hasPermission(role, "sessions:read", customPerms),
        badge:
          me.platformCapacity.activeLiveRooms > 0
            ? `${formatNumber(me.platformCapacity.activeLiveRooms)}/${formatNumber(
                me.platformCapacity.maxConcurrentRooms
              )}`
            : undefined,
        search: "bbb live session جلسه آنلاین",
      },
      {
        href: "/app/recordings",
        label: "جلسات ضبط‌شده",
        icon: Video,
        show: me.features?.recording === true && hasPermission(role, "recordings:read", customPerms),
        search: "recording ضبط",
      },
      {
        href: "/app/materials",
        label: "محتوای آموزشی",
        icon: FolderOpen,
        show: hasPermission(role, "materials:read", customPerms),
        search: "material file جزوه فایل",
      },
      {
        href: "/app/assignments",
        label: "تکالیف و تمرین‌ها",
        icon: FileText,
        show: hasPermission(role, "assessments:read", customPerms),
        search: "assignment تکلیف",
      },
      {
        href: "/app/exams",
        label: "آزمون‌ها",
        icon: CheckSquare,
        show: hasPermission(role, "assessments:read", customPerms),
        search: "exam آزمون",
      },
      {
        href: "/app/grades",
        label: "نمرات و کارنامه",
        icon: Award,
        show: hasPermission(role, "assessments:read", customPerms),
        search: "grade نمره کارنامه",
      },
      {
        href: "/app/attendance",
        label: "حضور و غیاب",
        icon: UserCheck,
        show: hasPermission(role, "attendance:read", customPerms),
        search: "attendance حضور",
      },
      {
        href: "/app/ai",
        label: "دستیار Paramis AI",
        icon: Sparkles,
        show: hasPermission(role, "ai:use", customPerms),
        badge: "هوشمند",
        search: "ai هوش مصنوعی",
      },
      {
        href: "/app/users",
        label: "کاربران و نقش‌ها",
        icon: Users,
        show: hasPermission(role, "users:read", customPerms),
        search: "user member نقش عضو",
      },
      {
        href: "/app/notifications",
        label: "اعلان‌ها",
        icon: Bell,
        show: true,
        badge: me.unreadNotifications > 0 ? formatNumber(me.unreadNotifications) : undefined,
        search: "notification اعلان",
      },
      {
        href: "/app/billing",
        label: "اشتراک و مصرف منابع",
        icon: CreditCard,
        show: hasPermission(role, "tenant:billing", customPerms),
        search: "billing invoice اشتراک فاکتور",
      },
      {
        href: "/app/settings",
        label: "تنظیمات و برندینگ",
        icon: Settings,
        show: hasPermission(role, "tenant:manage", customPerms),
        search: "settings تنظیمات",
      },
      {
        href: "/app/profile",
        label: "پروفایل و نشست‌ها",
        icon: User,
        show: true,
        search: "profile پروفایل نشست",
      },
    ];

    const visible = items.filter((i) => i.show);

    const groups: Array<{ id: string; label: string; match: (h: string) => boolean }> = [
      { id: "learn", label: "آموزش", match: (h) => ["/app/courses", "/app/classes", "/app/materials"].includes(h) },
      { id: "live", label: "کلاس آنلاین", match: (h) => ["/app/sessions", "/app/recordings"].includes(h) },
      {
        id: "assess",
        label: "ارزیابی",
        match: (h) => ["/app/assignments", "/app/exams", "/app/grades", "/app/attendance"].includes(h),
      },
      { id: "smart", label: "ابزار هوشمند", match: (h) => h === "/app/ai" },
      { id: "manage", label: "مدیریت سازمان", match: (h) => ["/app/users", "/app/settings", "/app/billing"].includes(h) },
      { id: "account", label: "حساب کاربری", match: (h) => ["/app/notifications", "/app/profile"].includes(h) },
    ];

    const result: NavGroup[] = [];
    const home = visible.find((i) => i.href === "/app");
    if (home) result.push({ id: "home", label: "", items: [home] });

    const used = new Set<string>(home ? ["/app"] : []);
    for (const g of groups) {
      const inGroup = visible.filter((i) => g.match(i.href));
      inGroup.forEach((i) => used.add(i.href));
      if (inGroup.length > 0) result.push({ id: g.id, label: g.label, items: inGroup });
    }

    const rest = visible.filter((i) => !used.has(i.href));
    if (rest.length > 0) result.push({ id: "misc", label: "", items: rest });

    return result;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    // Deferred so this effect never writes state synchronously.
    const timer = setTimeout(() => {
      try {
        setCollapsed(localStorage.getItem("paramis-sidebar-collapsed") === "1");
      } catch {
        // localStorage unavailable (private mode) — safe fallback
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("paramis-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const refreshMe = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) return;
      const data: MePayload = await res.json();
      if (!data.activeTenant && isPlatformAdmin(data.user.platformRole)) {
        router.replace("/platform");
        return;
      }
      setMe(data);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Close floating menus on outside click / escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTenantMenuOpen(false);
        setProfileMenuOpen(false);
        setMobileOpen(false);
      }
    };
    const onClick = () => {
      setTenantMenuOpen(false);
      setProfileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => window.addEventListener("click", onClick), 0);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
      clearTimeout(t);
    };
  }, []);

  const switchTenant = async (tenantId: string) => {
    setSwitching(true);
    setTenantMenuOpen(false);
    try {
      const res = await fetch("/api/v1/auth/switch-tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      if (res.ok) {
        await refreshMe();
        router.refresh();
        window.location.href = "/app";
      }
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  };

  if (loading || !me) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="flex flex-col items-center gap-4">
          <ParamisLogo />
          <div className="h-1.5 w-40 rounded-full bg-track overflow-hidden">
            <div
              className="h-full rounded-full bg-primary"
              style={{ animation: "px-indeterminate 1.2s ease-in-out infinite" }}
            />
          </div>
          <p className="text-xs font-medium text-ink-2">در حال آماده‌سازی فضای کاری سازمان...</p>
        </div>
      </div>
    );
  }

  const tenant = me.activeTenant;
  const role = me.activeMembership?.role ?? "student";
  const customPerms = me.activeMembership?.customPermissions ?? [];
  const kind = getWorkspaceKind(role);
  const accent = tenant?.brandColor || "#2F5BEA";

  const navGroups = buildNavGroups(me, kind, role, customPerms);
  const activeItem = navGroups
    .flatMap((g) => g.items)
    .find((i) => (i.href === "/app" ? pathname === "/app" : pathname.startsWith(i.href)));

  const filteredGroups = navQuery.trim()
    ? navGroups
        .map((g) => ({
          ...g,
          items: g.items.filter(
            (i) =>
              i.label.includes(navQuery.trim()) ||
              (i.search ?? "").toLowerCase().includes(navQuery.trim().toLowerCase())
          ),
        }))
        .filter((g) => g.items.length > 0)
    : navGroups;

  const paletteItems = navGroups.flatMap((g) =>
    g.items.filter((i) => i.show).map((i) => ({ href: i.href, label: i.label, icon: i.icon, search: i.search, group: g.label }))
  );

  const BOTTOM_NAV: Record<typeof kind, string[]> = {
    student: ["/app", "/app/sessions", "/app/assignments", "/app/exams"],
    instructor: ["/app", "/app/sessions", "/app/attendance", "/app/assignments"],
    admin: ["/app", "/app/sessions", "/app/classes", "/app/users"],
  };
  const allItems = navGroups.flatMap((g) => g.items);
  const bottomNavItems = BOTTOM_NAV[kind]
    .map((href) => allItems.find((i) => i.href === href))
    .filter((i): i is (typeof allItems)[number] => Boolean(i))
    .slice(0, 4);
  const SHORT_LABEL: Record<string, string> = {
    "/app": "خانه", "/app/sessions": "کلاس زنده", "/app/assignments": "تکالیف", "/app/exams": "آزمون‌ها",
    "/app/attendance": "حضور", "/app/classes": "کلاس‌ها", "/app/users": "کاربران",
  };
  const moreActive = !bottomNavItems.some((i) => (i.href === "/app" ? pathname === "/app" : pathname.startsWith(i.href)));

  const navList = (
    <nav className="nav-scroll flex-1 overflow-y-auto px-2.5 py-2.5" aria-label="ناوبری اصلی">
      {filteredGroups.length === 0 && (
        <p className="px-3 py-8 text-center text-xs text-ink-3">
          نتیجه‌ای برای «{navQuery}» پیدا نشد.
        </p>
      )}
      {filteredGroups.map((group) => (
        <div key={group.id} className="mb-3 last:mb-0">
          {group.label && !collapsed && (
            <p className="px-2.5 pb-1 text-[10.5px] font-bold text-ink-3">
              {group.label}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const isActive =
                item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg text-[13.5px] font-medium cursor-pointer",
                    "transition-colors duration-[140ms]",
                    "px-2.5 py-[7px]",
                    isActive
                      ? "nav-item-active text-ink font-bold shadow-[var(--shadow-sm)] ring-1 ring-line before:absolute before:inset-y-1.5 before:-start-2.5 before:w-[3px] before:rounded-full before:bg-[var(--tenant-accent)]"
                      : "text-body-2 hover:bg-fill-hover hover:text-ink"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-[18px] h-[18px] shrink-0 transition-colors",
                      isActive ? "text-[var(--tenant-accent)]" : "text-body-3 group-hover:text-body-2"
                    )}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && item.badge && (
                    <span
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0",
                        item.href === "/app/sessions"
                          ? "bg-success-soft text-success-deep border border-[rgba(25,168,120,0.22)]"
                          : item.href === "/app/ai"
                          ? "bg-primary-soft text-primary"
                          : "bg-danger text-white"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <WorkspaceContext.Provider value={{ me, loading, refreshMe, switchTenant }}>
      <CommandPalette items={paletteItems} open={paletteOpen} onOpenChange={setPaletteOpen} />
      <div
        className="min-h-screen flex bg-bg"
        style={{ "--tenant-accent": accent } as React.CSSProperties}
      >
        {/* Desktop sidebar (RTL start) */}
        <aside
          className={cn(
            "hidden lg:flex flex-col shrink-0 sticky top-0 h-screen z-20 bg-surface-2/80 backdrop-blur-xl border-e border-line transition-[width] duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
            collapsed ? "w-[76px]" : "w-[268px]"
          )}
        >
          {/* Brand */}
          <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-divider">
            <Link href="/app" className="min-w-0 rounded-lg">
              <ParamisLogo
                size={34}
                accent={accent}
                showText={!collapsed}
                subtitle={tenant ? `${tenant.slug}.lms.paramistech.ir` : undefined}
              />
            </Link>
            {!collapsed && (
              <IconButton icon={PanelLeftClose} label="جمع کردن نوار کناری" size="sm" onClick={toggleCollapsed} />
            )}
          </div>
          {collapsed && (
            <div className="px-2 pt-3">
              <IconButton icon={PanelLeftOpen} label="باز کردن نوار کناری" size="sm" onClick={toggleCollapsed} />
            </div>
          )}

          {/* Tenant switcher */}
          {tenant && !collapsed && (
            <div className="px-3 py-2.5 border-b border-divider relative">
              <button
                type="button"
                disabled={switching}
                onClick={(e) => {
                  e.stopPropagation();
                  setTenantMenuOpen((p) => !p);
                }}
                aria-haspopup="menu"
                aria-expanded={tenantMenuOpen}
                className="w-full flex items-center justify-between gap-2.5 p-2 rounded-xl bg-surface-2 hover:bg-fill border border-line transition-colors text-start cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">{tenant.name}</p>
                    <p className="text-[11px] text-ink-2 truncate">
                      {TENANT_ROLE_LABELS[role] ?? role} · {tenant.plan.code.toUpperCase()}
                    </p>
                  </div>
                </div>
                {me.memberships.length > 1 && (
                  <ChevronDown
                    className={cn("w-4 h-4 text-ink-3 shrink-0 transition-transform", tenantMenuOpen && "rotate-180")}
                    aria-hidden="true"
                  />
                )}
              </button>

              {tenantMenuOpen && me.memberships.length > 1 && (
                <div
                  role="menu"
                  className="absolute inset-x-3 top-[calc(100%-4px)] z-50 bg-surface border border-line rounded-xl shadow-[var(--shadow-lg)] p-1.5 space-y-1 anim-scale"
                >
                  <p className="px-2.5 py-1.5 text-[10px] font-bold text-ink-3">
                    تغییر سازمان فعال ({formatNumber(me.memberships.length)} عضویت)
                  </p>
                  {me.memberships.map((m) => (
                    <button
                      key={m.tenantId}
                      role="menuitem"
                      onClick={(e) => {
                        e.stopPropagation();
                        switchTenant(m.tenantId);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-start text-xs cursor-pointer transition-colors",
                        m.tenantId === tenant.id
                          ? "bg-primary-soft text-primary font-bold"
                          : "hover:bg-bg text-body"
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: m.brandColor }} />
                        <span className="truncate">{m.name}</span>
                      </span>
                      <span className="text-[10px] text-ink-2 shrink-0">
                        {TENANT_ROLE_LABELS[m.role] ?? m.role}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Nav search (expanded only) */}
          {!collapsed && (
            <div className="px-3 pt-2.5 pb-0.5">
              <SearchField
                value={navQuery}
                onChange={setNavQuery}
                placeholder="جست‌وجو در منو..."
                label="جست‌وجو در منوی ناوبری"
              />
            </div>
          )}

          {navList}

          {/* Sidebar footer */}
          <div className="p-3 border-t border-divider space-y-2">
            {isPlatformAdmin(me.user.platformRole) && (
              <Link
                href="/platform"
                className={cn(
                  "flex items-center gap-2 w-full px-3 py-2.5 rounded-xl bg-dark text-white text-xs font-bold hover:opacity-90 transition-colors",
                  collapsed && "justify-center"
                )}
                title="پنل مدیر کل پلتفرم"
              >
                <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
                {!collapsed && <span>پنل مدیر کل پلتفرم</span>}
              </Link>
            )}
            {!collapsed && (
              <div className="flex items-center justify-between gap-2 px-1.5 py-1.5">
                <Link href="/app/profile" className="flex items-center gap-2.5 min-w-0 rounded-lg">
                  <Avatar name={me.user.fullName} color={accent} size={34} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">{me.user.fullName}</p>
                    <p className="text-[10px] text-ink-3 truncate ltr-num text-end">{me.user.email}</p>
                  </div>
                </Link>
                <IconButton icon={LogOut} label="خروج از حساب" size="sm" variant="danger" onClick={handleLogout} />
              </div>
            )}
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden" data-overlay>
            <div
              className="absolute inset-0 bg-dark/55 backdrop-blur-[2px] anim-fade"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute inset-y-0 start-0 w-[300px] max-w-[86vw] bg-surface shadow-[var(--shadow-xl)] flex flex-col anim-slide-in pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
              <div className="h-16 px-4 flex items-center justify-between border-b border-divider">
                <ParamisLogo size={32} accent={accent} subtitle={tenant?.slug} />
                <IconButton icon={X} label="بستن منو" size="sm" onClick={() => setMobileOpen(false)} />
              </div>
              {tenant && (
                <div className="p-3 border-b border-divider">
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-2 border border-line">
                    <div
                      className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: accent }}
                    >
                      <Building2 className="w-[18px] h-[18px]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">{tenant.name}</p>
                      <p className="text-[11px] text-ink-2 truncate">{TENANT_ROLE_LABELS[role] ?? role}</p>
                    </div>
                  </div>
                </div>
              )}
              {navList}
              <div className="p-3 border-t border-divider">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-danger-soft text-danger text-xs font-bold hover:bg-danger-soft/70 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>خروج از حساب</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Topbar */}
          <header className="h-16 glass border-b border-line sticky top-0 z-30 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <IconButton icon={Menu} label="باز کردن منو" onClick={() => setMobileOpen(true)} className="lg:hidden" />
              <IconButton
                icon={collapsed ? PanelLeftOpen : PanelLeftClose}
                label={collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"}
                onClick={toggleCollapsed}
                className="hidden lg:inline-flex"
              />
              <div className="min-w-0">
                <h1 className="text-[15px] font-extrabold text-ink truncate leading-tight">
                  {activeItem?.label ?? "فضای کاری"}
                </h1>
                {tenant && (
                  <p className="text-[11px] text-ink-3 truncate hidden sm:block">
                    {kind === "student" ? `پنل دانشجو · ${tenant.name}` : kind === "instructor" ? `پنل استاد · ${tenant.name}` : <span className="font-mono ltr-num">{tenant.slug}.lms.paramistech.ir</span>}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
              {kind !== "student" && (
                <>
              {/* Live capacity pill */}
              <Link
                href="/app/sessions"
                className={cn(
                  "hidden sm:inline-flex items-center gap-2 px-3 h-9 rounded-full text-[11px] font-bold border transition-colors whitespace-nowrap",
                  me.platformCapacity.remainingRooms === 0
                    ? "bg-danger-soft text-danger-deep border-[rgba(228,85,101,0.22)]"
                    : "bg-success-soft text-success-deep border-[rgba(25,168,120,0.22)] hover:brightness-95"
                )}
                title="ظرفیت کلاس‌های آنلاین هم‌زمان در کل پلتفرم"
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full animate-pulse",
                    me.platformCapacity.remainingRooms === 0 ? "bg-danger" : "bg-success"
                  )}
                  aria-hidden="true"
                />
                <span className="hidden md:inline">اتاق‌های زنده:</span>
                <span className="tabular-nums">
                  {formatNumber(me.platformCapacity.activeLiveRooms)}/
                  {formatNumber(me.platformCapacity.maxConcurrentRooms)}
                </span>
              </Link>
                </>
              )}

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden md:inline-flex items-center gap-2 h-9 ps-3 pe-2 rounded-full border border-line bg-fill/60 text-[12px] text-ink-3 hover:bg-fill hover:text-ink transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>جست‌وجوی سریع</span>
                <kbd className="font-mono text-[10px] border border-line rounded px-1 bg-surface">Ctrl K</kbd>
              </button>
              <IconButton icon={Search} label="جست‌وجو" className="md:hidden" onClick={() => setPaletteOpen(true)} />

              <ThemeToggle />
              <NotificationBell unread={me.unreadNotifications} onChanged={refreshMe} />

              {/* Profile menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setProfileMenuOpen((p) => !p);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="منوی پروفایل کاربری"
                  className="flex items-center gap-2 ps-1 pe-2 h-10 rounded-full hover:bg-fill transition-colors cursor-pointer"
                >
                  <Avatar name={me.user.fullName} color={accent} size={32} />
                  <ChevronDown
                    className={cn("hidden sm:block w-3.5 h-3.5 text-ink-3 transition-transform", profileMenuOpen && "rotate-180")}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute top-full mt-2 end-0 w-[min(15rem,calc(100vw-2rem))] bg-surface border border-line rounded-xl shadow-[var(--shadow-lg)] p-1.5 z-50 anim-scale"
                  >
                    <div className="px-3 py-2.5 border-b border-divider mb-1">
                      <p className="text-xs font-bold text-ink truncate">{me.user.fullName}</p>
                      <p className="text-[10px] text-ink-3 truncate ltr-num text-end">{me.user.email}</p>
                    </div>
                    <Link
                      href="/app/profile"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-body hover:bg-bg cursor-pointer"
                    >
                      <User className="w-4 h-4 text-body-3" aria-hidden="true" />
                      پروفایل و نشست‌ها
                    </Link>
                    <Link
                      href="/app/settings"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-body hover:bg-bg cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-body-3" aria-hidden="true" />
                      تنظیمات سازمان
                    </Link>
                    <Link
                      href="/"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-body hover:bg-bg cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-body-3" aria-hidden="true" />
                      سایت عمومی Paramis
                    </Link>
                    <button
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-danger hover:bg-danger-soft cursor-pointer mt-1"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      خروج از حساب
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-10 max-w-[1400px] w-full mx-auto">
            {tenant?.status === "suspended" ? (
              <div className="surface-card p-10 text-center max-w-lg mx-auto my-12 border-[rgba(228,85,101,0.2)]">
                <div className="w-14 h-14 rounded-2xl bg-danger-soft text-danger flex items-center justify-center mx-auto mb-4">
                  <Building2 className="w-7 h-7" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-extrabold text-danger-deep">سازمان معلق شده است</h2>
                <p className="text-sm text-ink-2 mt-2 leading-7">
                  دسترسی به فضای کاری «{tenant.name}» به دلیل وضعیت اشتراک یا تصمیم مدیر پلتفرم موقتاً مسدود است.
                </p>
              </div>
            ) : (
              children
            )}
          </main>
        </div>

        {/* Mobile bottom nav */}
        <nav
          className="lg:hidden fixed bottom-3 inset-x-3 z-40 glass rounded-[1.75rem] border border-line shadow-[var(--shadow-lg)] px-2 pt-1.5 pb-1.5 mb-[env(safe-area-inset-bottom)] grid grid-flow-col auto-cols-fr"
          aria-label="ناوبری سریع موبایل"
        >
          {bottomNavItems.map((item) => {
            const isActive =
              item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 py-1.5 min-h-[52px] justify-center rounded-2xl text-[10px] font-semibold cursor-pointer transition-all active:scale-95",
                  isActive ? "text-ink" : "text-ink-3 hover:text-ink-2"
                )}
              >
                <span className={cn("grid place-items-center w-11 h-7 rounded-full transition-colors", isActive && "bg-primary text-white shadow-[var(--shadow-md)]")}>
                  <Icon className="w-[20px] h-[20px]" aria-hidden="true" />
                </span>
                <span className="truncate max-w-full px-1">{SHORT_LABEL[item.href] ?? item.label.split(" ")[0]}</span>
                {item.badge && (
                  <span className="absolute top-0.5 end-2 min-w-[15px] h-[15px] px-1 rounded-full bg-danger text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="همه بخش‌ها"
            className={cn(
              "relative flex flex-col items-center gap-0.5 py-1.5 min-h-[52px] justify-center rounded-2xl text-[10px] font-semibold cursor-pointer transition-all active:scale-95",
              moreActive ? "text-ink" : "text-ink-3 hover:text-ink-2"
            )}
          >
            <span className={cn("grid place-items-center w-11 h-7 rounded-full transition-colors", moreActive && "bg-primary-soft text-primary ring-1 ring-[color-mix(in_srgb,var(--color-primary)_20%,transparent)]")}>
              <Menu className="w-[20px] h-[20px]" aria-hidden="true" />
            </span>
            <span>بیشتر</span>
          </button>
        </nav>
      </div>
    </WorkspaceContext.Provider>
  );
}
