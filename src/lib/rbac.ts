export type TenantRole =
  | "org_owner"
  | "org_admin"
  | "academic_manager"
  | "instructor"
  | "teaching_assistant"
  | "student"
  | "guest";

export type PlatformRole = "none" | "super_admin" | "platform_support" | "billing_admin";

export type Permission =
  | "tenant:manage"
  | "tenant:billing"
  | "users:read"
  | "users:manage"
  | "courses:read"
  | "courses:manage"
  | "classes:read"
  | "classes:manage"
  | "sessions:read"
  | "sessions:create"
  | "sessions:moderate"
  | "recordings:read"
  | "recordings:manage"
  | "attendance:read"
  | "attendance:manage"
  | "materials:read"
  | "materials:manage"
  | "assessments:read"
  | "assessments:manage"
  | "assessments:grade"
  | "announcements:create"
  | "audit:read"
  | "ai:use";

const ROLE_PERMISSIONS: Record<TenantRole, Permission[]> = {
  org_owner: [
    "tenant:manage",
    "tenant:billing",
    "users:read",
    "users:manage",
    "courses:read",
    "courses:manage",
    "classes:read",
    "classes:manage",
    "sessions:read",
    "sessions:create",
    "sessions:moderate",
    "recordings:read",
    "recordings:manage",
    "attendance:read",
    "attendance:manage",
    "materials:read",
    "materials:manage",
    "assessments:read",
    "assessments:manage",
    "assessments:grade",
    "announcements:create",
    "audit:read",
    "ai:use",
  ],
  org_admin: [
    "tenant:manage",
    "tenant:billing",
    "users:read",
    "users:manage",
    "courses:read",
    "courses:manage",
    "classes:read",
    "classes:manage",
    "sessions:read",
    "sessions:create",
    "sessions:moderate",
    "recordings:read",
    "recordings:manage",
    "attendance:read",
    "attendance:manage",
    "materials:read",
    "materials:manage",
    "assessments:read",
    "assessments:manage",
    "assessments:grade",
    "announcements:create",
    "audit:read",
    "ai:use",
  ],
  academic_manager: [
    "users:read",
    "users:manage",
    "courses:read",
    "courses:manage",
    "classes:read",
    "classes:manage",
    "sessions:read",
    "sessions:create",
    "sessions:moderate",
    "recordings:read",
    "recordings:manage",
    "attendance:read",
    "attendance:manage",
    "materials:read",
    "materials:manage",
    "assessments:read",
    "assessments:manage",
    "assessments:grade",
    "announcements:create",
    "ai:use",
  ],
  instructor: [
    "courses:read",
    "courses:manage",
    "classes:read",
    "sessions:read",
    "sessions:create",
    "sessions:moderate",
    "recordings:read",
    "recordings:manage",
    "attendance:read",
    "attendance:manage",
    "materials:read",
    "materials:manage",
    "assessments:read",
    "assessments:manage",
    "assessments:grade",
    "announcements:create",
    "ai:use",
  ],
  teaching_assistant: [
    "courses:read",
    "classes:read",
    "sessions:read",
    "sessions:moderate",
    "recordings:read",
    "attendance:read",
    "attendance:manage",
    "materials:read",
    "materials:manage",
    "assessments:read",
    "assessments:grade",
    "ai:use",
  ],
  student: [
    "courses:read",
    "classes:read",
    "sessions:read",
    "recordings:read",
    "attendance:read",
    "materials:read",
    "assessments:read",
    "ai:use",
  ],
  guest: ["courses:read", "sessions:read", "materials:read"],
};

export function hasPermission(
  role: string,
  permission: Permission,
  customPermissions: string[] = []
): boolean {
  if (customPermissions.includes(permission)) return true;
  const list = ROLE_PERMISSIONS[role as TenantRole];
  if (!list) return false;
  return list.includes(permission);
}

export function isAdminRole(role: string): boolean {
  return role === "org_owner" || role === "org_admin" || role === "academic_manager";
}

export function isInstructorRole(role: string): boolean {
  return role === "instructor" || role === "teaching_assistant";
}

export function isPlatformAdmin(platformRole: string): boolean {
  return (
    platformRole === "super_admin" ||
    platformRole === "platform_support" ||
    platformRole === "billing_admin"
  );
}

export function getWorkspaceKind(role: string): "admin" | "instructor" | "student" {
  if (isAdminRole(role)) return "admin";
  if (isInstructorRole(role)) return "instructor";
  return "student";
}
