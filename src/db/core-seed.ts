import { db } from "./index";
import { plans, systemSettings } from "./schema";

/** Platform settings + SaaS plans. Idempotent; safe in production. */
export async function seedCore(): Promise<void> {
  // 1. System Settings (Global Platform BBB Capacity Scheduler)
  await db
    .insert(systemSettings)
    .values([
      {
        key: "bbb_capacity",
        valueJson: {
          maxConcurrentRooms: 3,
          maxParticipantsPerRoom: 50,
          bbbNodeStatus: "healthy",
          bbbNodeHost: "bbb-node-01.paramistech.ir",
          bbbVersion: "BigBlueButton 3.x / 4.x Ready",
        },
      },
      {
        key: "ai_gateway",
        valueJson: {
          enabled: true,
          providers: ["openai", "gemini", "paramis-local"],
          defaultProvider: "paramis-local",
          status: "ready_preview",
        },
      },
    ])
    .onConflictDoNothing();

  // 2. SaaS Plans (Starter, Professional, Enterprise)
  const planDefinitions = [
    {
      code: "starter",
      nameFa: "پلن شروع (Starter)",
      subtitleFa: "آموزشگاه‌های کوچک و مدرسان مستقل",
      descriptionFa: "شروع سریع آموزش آنلاین با مدیریت دوره‌ها، تکالیف، آزمون و یک کلاس زنده مستقل.",
      priceMonthlyToman: 2900000,
      priceYearlyToman: 29000000,
      maxUsers: 80,
      maxClasses: 6,
      maxConcurrentRooms: 1,
      maxParticipantsPerRoom: 50,
      storageLimitGb: 20,
      recordingEnabled: true,
      customBranding: false,
      customDomain: false,
      aiGatewayEnabled: false,
      isPopular: false,
      sortOrder: 1,
      featuresJson: [
        "تا ۸۰ کاربر فعال و ۶ کلاس اجرایی",
        "۱ اتاق کلاس آنلاین هم‌زمان (تا ۵۰ نفر)",
        "۲۰ گیگابایت فضای ذخیره‌سازی و ضبط",
        "داشبورد اختصاصی استاد و دانشجو",
        "مدیریت تکالیف، آزمون و حضور و غیاب خودکار",
        "زیردامنه اختصاصی روی lms.paramistech.ir",
      ],
    },
    {
      code: "professional",
      nameFa: "پلن حرفه‌ای (Professional)",
      subtitleFa: "مراکز آموزشی و آکادمی‌های در حال رشد",
      descriptionFa: "امکانات کامل SaaS با برندینگ اختصاصی، گزارش‌های تحلیلی پیشرفته و دسترسی به Paramis AI.",
      priceMonthlyToman: 6900000,
      priceYearlyToman: 69000000,
      maxUsers: 350,
      maxClasses: 25,
      maxConcurrentRooms: 2,
      maxParticipantsPerRoom: 50,
      storageLimitGb: 100,
      recordingEnabled: true,
      customBranding: true,
      customDomain: false,
      aiGatewayEnabled: true,
      isPopular: true,
      sortOrder: 2,
      featuresJson: [
        "تا ۳۵۰ کاربر فعال و ۲۵ کلاس اجرایی",
        "تا ۲ اتاق کلاس آنلاین هم‌زمان (هر کدام ۵۰ نفر)",
        "۱۰۰ گیگابایت فضای ذخیره‌سازی و آرشیو ضبط",
        "برندینگ اختصاصی (لوگو، رنگ و سیاست‌ها)",
        "دسترسی به درگاه هوشمند Paramis AI",
        "گزارش‌های پیشرفته، کارنامه PDF و خروجی اکسل",
      ],
    },
    {
      code: "enterprise",
      nameFa: "پلن سازمانی (Enterprise)",
      subtitleFa: "مجموعه‌های بزرگ، دانشگاه‌ها و سازمان‌ها",
      descriptionFa: "حداکثر ظرفیت، اتصال دامنه اختصاصی، لاگ‌های امنیتی پیشرفته و پشتیبانی اختصاصی.",
      priceMonthlyToman: 14900000,
      priceYearlyToman: 149000000,
      maxUsers: 2000,
      maxClasses: 120,
      maxConcurrentRooms: 3,
      maxParticipantsPerRoom: 50,
      storageLimitGb: 500,
      recordingEnabled: true,
      customBranding: true,
      customDomain: true,
      aiGatewayEnabled: true,
      isPopular: false,
      sortOrder: 3,
      featuresJson: [
        "تا ۲۰۰۰ کاربر فعال و ۱۲۰ کلاس اجرایی",
        "تا ۳ اتاق کلاس آنلاین هم‌زمان (۱۵۰ نفر)",
        "۵۰۰ گیگابایت فضای ذخیره‌سازی S3 مجزا",
        "پشتیبانی از دامنه اختصاصی مشتری",
        "دسترسی کامل به Paramis AI و API سازمانی",
        "پشتیبانی ویژه، SLA ۹۹.۵٪ و زیرساخت اختصاصی",
      ],
    },
  ];

  for (const p of planDefinitions) {
    await db.insert(plans).values(p).onConflictDoNothing({ target: plans.code });
  }

}
