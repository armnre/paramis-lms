const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toFaDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "۰";
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "۰";
  return new Intl.NumberFormat("fa-IR").format(n);
}

export function formatToman(amount: number): string {
  if (amount <= 0) return "رایگان / آزمایشی";
  return `${new Intl.NumberFormat("fa-IR").format(amount)} تومان`;
}

export function formatJalaliDate(
  dateInput: string | Date | null | undefined,
  options?: { withTime?: boolean; timezone?: string }
): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";
  const tz = options?.timezone || "Asia/Tehran";
  if (options?.withTime) {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: tz,
    }).format(date);
  }
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: tz,
  }).format(date);
}

export function formatTimeOnly(dateInput: string | Date | null | undefined, timezone = "Asia/Tehran"): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(date);
}

export function formatStorage(mb: number): string {
  if (mb >= 1024) {
    return `${toFaDigits((mb / 1024).toFixed(1))} گیگابایت`;
  }
  return `${formatNumber(Math.round(mb))} مگابایت`;
}

export const TENANT_ROLE_LABELS: Record<string, string> = {
  org_owner: "مالک سازمان",
  org_admin: "مدیر سازمان",
  academic_manager: "مدیر آموزشی",
  instructor: "استاد",
  teaching_assistant: "دستیار استاد",
  student: "دانشجو",
  guest: "مهمان",
};

export const PLATFORM_ROLE_LABELS: Record<string, string> = {
  none: "کاربر سازمانی",
  super_admin: "مدیر کل پلتفرم",
  platform_support: "پشتیبان پلتفرم",
  billing_admin: "مدیر مالی و اشتراک",
};

export const SESSION_STATUS_META: Record<string, { label: string; className: string }> = {
  live: { label: "در حال برگزاری", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  scheduled: { label: "زمان‌بندی‌شده", className: "bg-amber-50 text-amber-700 border-amber-200" },
  ended: { label: "پایان‌یافته", className: "bg-slate-100 text-slate-600 border-slate-200" },
  cancelled: { label: "لغوشده", className: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const RECORDING_STATUS_META: Record<string, { label: string; className: string }> = {
  ready: { label: "آماده پخش", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  processing: { label: "در حال پردازش", className: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  pending: { label: "در صف همگام‌سازی", className: "bg-amber-50 text-amber-700 border-amber-200" },
  failed: { label: "خطا در پردازش", className: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const ATTENDANCE_STATUS_META: Record<string, { label: string; className: string }> = {
  present: { label: "حاضر", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  late: { label: "تأخیر", className: "bg-amber-50 text-amber-700 border-amber-200" },
  absent: { label: "غایب", className: "bg-rose-50 text-rose-700 border-rose-200" },
  excused: { label: "غیبت موجه", className: "bg-sky-50 text-sky-700 border-sky-200" },
};

export const MATERIAL_CATEGORY_LABELS: Record<string, string> = {
  pdf: "فایل PDF / جزوه",
  slides: "اسلاید و پاورپوینت",
  video: "ویدئوی آموزشی",
  audio: "فایل صوتی",
  image: "تصویر و اینفوگرافیک",
  link: "لینک منبع خارجی",
  article: "متن آموزشی",
};

export function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`;
  }
  return (parts[0] ?? "پ").slice(0, 2);
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
