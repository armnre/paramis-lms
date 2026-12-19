import { z } from "zod";

// Every zod message across the API is Persian by default.
z.config(z.locales.fa());

const FIELD_LABELS: Record<string, string> = {
  fullName: "نام و نام خانوادگی",
  name: "نام",
  email: "ایمیل",
  phone: "شماره موبایل",
  password: "رمز عبور",
  newPassword: "رمز عبور جدید",
  currentPassword: "رمز عبور فعلی",
  role: "نقش",
  title: "عنوان",
  description: "توضیحات",
  code: "کد",
  slug: "شناسه زیردامنه",
  tenantName: "نام آموزشگاه",
  classId: "کلاس",
  courseId: "دوره",
  instructorId: "استاد",
  capacity: "ظرفیت",
  scheduledStartAt: "زمان شروع",
  durationMinutes: "مدت جلسه",
  maxParticipants: "ظرفیت جلسه",
  dueAt: "مهلت",
  startsAt: "زمان شروع",
  endsAt: "زمان پایان",
  body: "متن",
  brandColor: "رنگ برند",
  customDomain: "دامنه اختصاصی",
  website: "وب‌سایت",
  supportEmail: "ایمیل پشتیبانی",
  priceMonthlyToman: "قیمت ماهانه",
  priceYearlyToman: "قیمت سالانه",
};

/** One clear Persian sentence for the first problem in a zod error. */
export function friendlyZodError(error: z.ZodError, fallback = "اطلاعات وارد‌شده کامل یا درست نیست."): string {
  const issue = error.issues[0];
  if (!issue) return fallback;
  const key = [...issue.path].reverse().find((p) => typeof p === "string") as string | undefined;
  const label = key ? FIELD_LABELS[key] : undefined;
  // Custom messages (already Persian, written by us) are returned as-is.
  if (/[\u0600-\u06FF]/.test(issue.message) && !issue.message.startsWith("ورودی") && !issue.message.includes("خیلی")) {
    return issue.message;
  }
  if (!label) return issue.message || fallback;
  switch (issue.code) {
    case "too_small":
      return issue.origin === "string"
        ? `«${label}» حداقل ${issue.minimum} کاراکتر باشد.`
        : `«${label}» از حداقل مجاز کمتر است.`;
    case "too_big":
      return issue.origin === "string" ? `«${label}» بیش از حد طولانی است.` : `«${label}» از حداکثر مجاز بیشتر است.`;
    case "invalid_format":
      return `«${label}» معتبر نیست.`;
    case "invalid_type":
      return `«${label}» را وارد کنید.`;
    case "invalid_value":
      return `یک گزینه معتبر برای «${label}» انتخاب کنید.`;
    default:
      return `«${label}» درست وارد نشده است.`;
  }
}
