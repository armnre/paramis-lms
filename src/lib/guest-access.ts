import { randomBytes } from "crypto";
import { z } from "zod";
import type { GuestField } from "@/db/schema";

/** Short, unambiguous code used in public guest links: /join/<code>. */
export function generatePublicCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export const guestFieldsSchema = z
  .array(
    z.object({
      key: z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/),
      label: z.string().trim().min(1).max(60),
      type: z.enum(["text", "phone", "email", "number", "select"]),
      required: z.boolean(),
      options: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    })
  )
  .max(10);

/** Validates guest answers against the organizer's field definitions. Returns an error message or null. */
export function validateGuestAnswers(fields: GuestField[], answers: Record<string, string>): string | null {
  for (const f of fields) {
    const v = (answers[f.key] ?? "").trim();
    if (!v) {
      if (f.required) return `«${f.label}» را وارد کنید.`;
      continue;
    }
    if (v.length > 200) return `«${f.label}» بیش از حد طولانی است.`;
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `«${f.label}» یک ایمیل معتبر نیست.`;
    if (f.type === "phone" && !/^[0-9۰-۹+\-\s]{7,16}$/.test(v)) return `«${f.label}» یک شماره معتبر نیست.`;
    if (f.type === "number" && !/^[0-9۰-۹.]+$/.test(v)) return `«${f.label}» باید عدد باشد.`;
    if (f.type === "select" && f.options && !f.options.includes(v)) return `یک گزینه برای «${f.label}» انتخاب کنید.`;
  }
  return null;
}

export const ACCESS_MODE_LABELS: Record<string, string> = {
  enrolled: "خصوصی — فقط کاربران تعریف‌شده",
  guest: "عمومی — ورود مهمان با لینک",
  both: "ترکیبی — کاربران + مهمان",
};
