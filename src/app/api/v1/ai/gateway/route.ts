import { friendlyZodError } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { requireTenantAuth } from "@/lib/auth";
import { getTenantEntitlements } from "@/lib/entitlements";

const aiSchema = z.object({
  mode: z.enum(["quiz_generator", "lesson_summary", "study_plan", "qa_assistant"]),
  courseId: z.string().uuid().optional(),
  prompt: z.string().trim().min(3).max(1500),
});

/**
 * Paramis AI Multi-Provider Gateway (Phase 2 Foundation).
 * Enforces `aiGatewayEnabled` via central Entitlements engine.
 * Supports optional external OPENAI_API_KEY, otherwise uses structured course-aware
 * Persian synthesis grounded strictly in the tenant's own course data.
 */
export async function POST(req: NextRequest) {
  const auth = await requireTenantAuth("ai:use");
  if (!auth.ok) return auth.response;

  const ent = await getTenantEntitlements(auth.ctx.tenantId);
  if (!ent.limits.aiGatewayEnabled) {
    return NextResponse.json(
      {
        error: `دستیار هوشمند Paramis AI در پلن «${ent.plan.nameFa}» غیرفعال است. برای دسترسی، پلن سازمان را به حرفه‌ای (Professional) یا سازمانی ارتقا دهید.`,
      },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = aiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: friendlyZodError(parsed.error, "درخواست هوش مصنوعی نامعتبر است.") }, { status: 400 });
  }

  const { mode, courseId, prompt } = parsed.data;
  let courseTitle = "دوره جاری سازمان";
  let syllabusTopics: string[] = [];

  if (courseId) {
    const [course] = await db
      .select()
      .from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.tenantId, auth.ctx.tenantId)))
      .limit(1);
    if (course) {
      courseTitle = course.title;
      syllabusTopics = course.syllabusJson.flatMap((m) => [m.title, ...m.topics]);
    }
  }

  const topicPreview =
    syllabusTopics.length > 0 ? syllabusTopics.slice(0, 5).join("، ") : prompt;

  let output = "";
  let provider = "paramis-ai-gateway-preview";

  // Optional live OpenAI call if server operator configured OPENAI_API_KEY
  if (process.env.OPENAI_API_KEY) {
    try {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: `تو دستیار آموزشی هوشمند Paramis AI هستی. همیشه به زبان فارسی روان و دقیق پاسخ بده. دوره: ${courseTitle}. سرفصل‌ها: ${topicPreview}. حالت: ${mode}.`,
            },
            { role: "user", content: prompt },
          ],
          max_tokens: 700,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (resp.ok) {
        const data = await resp.json();
        output = data.choices?.[0]?.message?.content ?? "";
        provider = "openai:gpt-4o-mini";
      }
    } catch {
      // Fallback gracefully to deterministic structured preview
    }
  }

  if (!output) {
    if (mode === "quiz_generator") {
      output = [
        `نمونه سؤالات پیشنهادی برای «${courseTitle}» (موضوع: ${prompt}):`,
        ``,
        `۱. [تستی - ۵ نمره] کدام مورد بهترین رویکرد عملی برای پیاده‌سازی «${prompt}» در محیط واقعی است؟`,
        `   الف) طراحی ماژولار با تفکیک دقیق داده‌ها و ارزیابی مستمر (پاسخ صحیح)`,
        `   ب) حذف لایه‌های اعتبارسنجی برای افزایش سرعت ظاهری`,
        `   ج) نگهداری کلیدهای محرمانه در سمت کاربر`,
        `   د) اجرای تمام پردازش‌های سنگین بدون صف و نظارت`,
        ``,
        `۲. [صحیح/غلط - ۵ نمره] ارزیابی دوره‌ای معیارهای عملکرد و رعایت سرفصل‌های (${topicPreview}) مستقیماً در پایداری خروجی مؤثر است.`,
        `   پاسخ صحیح: صحیح`,
        ``,
        `۳. [تشریحی - ۱۰ نمره] یک سناریوی کاربردی مرتبط با «${prompt}» طراحی کنید و سه ریسک اصلی به همراه راهکار کاهش آن‌ها را توضیح دهید.`,
      ].join("\n");
    } else if (mode === "lesson_summary") {
      output = [
        `خلاصه ساختاربندی‌شده درس — «${courseTitle}»:`,
        ``,
        `• محور اصلی: ${prompt}`,
        `• مفاهیم کلیدی مرتبط با سرفصل: ${topicPreview}`,
        `• نکات طلایی برای مرور سریع:`,
        `  ۱) درک عمیق پیش‌نیازها و ارتباط هر ماژول با مسئله واقعی.`,
        `  ۲) پیاده‌سازی گام‌به‌گام به همراه تست‌های صحت و کنترل خطا.`,
        `  ۳) مستندسازی تصمیمات فنی و تحلیل نتایج در گزارش پایانی.`,
        `• پیشنهاد فعالیت تکمیلی: مطالعه مجدد جزوه فصل مربوطه و حل تمرین عملی پیش از جلسه آنلاین بعدی.`,
      ].join("\n");
    } else if (mode === "study_plan") {
      output = [
        `مسیر مطالعه شخصی‌سازی‌شده ۷ روزه برای «${courseTitle}»:`,
        ``,
        `• روز ۱ و ۲: مرور مفاهیم پایه و جزوه اصلی با تمرکز بر «${prompt}» (۹۰ دقیقه در روز).`,
        `• روز ۳: مشاهده بازپخش جلسه ضبط‌شده در آرشیو BigBlueButton و یادداشت‌برداری نکات کلیدی.`,
        `• روز ۴ و ۵: اجرای تمرین عملی و بررسی سرفصل‌های: ${topicPreview}.`,
        `• روز ۶: شرکت در آزمون آزمایشی و تحلیل نقاط ضعف.`,
        `• روز ۷: جمع‌بندی نهایی، ارسال تکلیف و ثبت سؤالات برای طرح در کلاس زنده.`,
      ].join("\n");
    } else {
      output = [
        `پاسخ دستیار هوشمند دوره «${courseTitle}» به پرسش شما:`,
        ``,
        `پرسش: «${prompt}»`,
        ``,
        `بر اساس ساختار و سرفصل‌های ثبت‌شده این دوره (${topicPreview})، پیشنهاد می‌شود موضوع را در سه لایه بررسی کنید:`,
        `۱) تعریف دقیق مسئله و ورودی/خروجی‌های مورد انتظار.`,
        `۲) انتخاب الگوی معماری یا روش استاندارد متناسب با مقیاس پروژه.`,
        `۳) اعتبارسنجی خروجی با داده‌های واقعی و مقایسه با معیارهای پذیرش دوره.`,
        ``,
        `توجه: این پاسخ در حالت پیش‌نمایش AI Gateway چندارائه‌دهنده‌ای پارامیس (محدود به داده‌های سازمان شما) تولید شده است. در صورت اتصال کلید API ارائه‌دهنده خارجی در تنظیمات سرور، پاسخ‌دهی زنده LLM فعال می‌شود.`,
      ].join("\n");
    }
  }

  return NextResponse.json({
    ok: true,
    provider,
    mode,
    tenantScoped: true,
    output,
  });
}
