import "dotenv/config";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
  console.error("Refusing to seed demo accounts in production. Set ALLOW_DEMO_SEED=true only on non-production databases.");
  process.exit(1);
}
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { applyTenantRlsPolicies } from "./rls";
import {
  announcements,
  assignments,
  attendanceRecords,
  auditLogs,
  classes,
  classSessions,
  courses,
  departments,
  enrollments,
  examAttempts,
  exams,
  invoices,
  materials,
  memberships,
  notifications,
  plans,
  readinessChecklist,
  recordings,
  submissions,
  systemSettings,
  tenants,
  users,
} from "./schema";

async function seed() {
  console.log("Seeding PARAMIS LMS Multi-Tenant SaaS database...");

  const passwordHash = await bcrypt.hash("Paramis123!", 10);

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

  const allPlans = await db.select().from(plans);
  const starterPlan = allPlans.find((p) => p.code === "starter")!;
  const proPlan = allPlans.find((p) => p.code === "professional")!;
  const entPlan = allPlans.find((p) => p.code === "enterprise")!;

  // 3. Check if main seed already applied
  const existingTenantA = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, "academy-a"))
    .limit(1);

  if (existingTenantA.length === 0) {
    const now = Date.now();
    const day = 1000 * 60 * 60 * 24;
    const hour = 1000 * 60 * 60;

    // Create 3 Independent Pilot Organizations
    const [tenantA, tenantB, tenantC] = await db
      .insert(tenants)
      .values([
        {
          slug: "academy-a",
          name: "آکادمی هوش مصنوعی پارس",
          description: "مرکز تخصصی آموزش یادگیری ماشین، علم داده و مهندسی نرم‌افزار ابری",
          brandColor: "#4F46E5",
          timezone: "Asia/Tehran",
          status: "active",
          planId: proPlan.id,
          subscriptionStatus: "active",
          billingCycle: "yearly",
          subscriptionEndsAt: new Date(now + 240 * day),
          storageUsedMb: 18420,
          policiesJson: {
            minAttendancePercent: 80,
            lateThresholdMinutes: 10,
            allowAssignmentResubmission: true,
            defaultRecordingEnabled: true,
            waitingRoomDefault: false,
            allowStudentDownload: true,
          },
        },
        {
          slug: "academy-b",
          name: "آموزشگاه فناوری و زبان آتیه",
          description: "آکادمی آموزش برنامه‌نویسی وب، طراحی محصول و زبان‌های تخصصی",
          brandColor: "#0D9488",
          timezone: "Asia/Tehran",
          status: "active",
          planId: starterPlan.id,
          subscriptionStatus: "active",
          billingCycle: "monthly",
          subscriptionEndsAt: new Date(now + 22 * day),
          storageUsedMb: 6350,
          policiesJson: {
            minAttendancePercent: 75,
            lateThresholdMinutes: 15,
            allowAssignmentResubmission: true,
            defaultRecordingEnabled: true,
            waitingRoomDefault: true,
            allowStudentDownload: true,
          },
        },
        {
          slug: "academy-c",
          name: "مرکز آموزش سازمانی رادمان",
          description: "دانشگاه سازمانی و دوره های مدیریت محصول، رهبری و تحول دیجیتال",
          brandColor: "#D97706",
          customDomain: "learn.radman-group.ir",
          timezone: "Asia/Tehran",
          status: "active",
          planId: entPlan.id,
          subscriptionStatus: "active",
          billingCycle: "yearly",
          subscriptionEndsAt: new Date(now + 310 * day),
          storageUsedMb: 42800,
          policiesJson: {
            minAttendancePercent: 85,
            lateThresholdMinutes: 5,
            allowAssignmentResubmission: false,
            defaultRecordingEnabled: true,
            waitingRoomDefault: true,
            allowStudentDownload: false,
          },
        },
      ])
      .returning();

    // Create Users (Strict separation: Super Admin has NO tenant memberships)
    const [
      superAdmin,
      ownerA,
      ownerB,
      ownerC,
      instructorMain,
      instructorC,
      taA,
      studentA,
      studentA2,
      studentA3,
      studentB,
      studentC,
    ] = await db
      .insert(users)
      .values([
        {
          email: "superadmin@paramistech.ir",
          phone: "09120001001",
          passwordHash,
          fullName: "مهندس کاوه راد",
          education: "کارشناسی ارشد معماری سیستم‌های توزیع‌شده",
          bio: "مدیر کل زیرساخت ابری و پلتفرم SaaS پارامیس",
          platformRole: "super_admin",
        },
        {
          email: "owner-a@paramistech.ir",
          phone: "09121112001",
          passwordHash,
          fullName: "دکتر سارا محمدی",
          education: "دکترای هوش مصنوعی - دانشگاه صنعتی شریف",
          bio: "مؤسس و مدیر آکادمی هوش مصنوعی پارس",
          platformRole: "none",
        },
        {
          email: "owner-b@paramistech.ir",
          phone: "09122223001",
          passwordHash,
          fullName: "آرش کریمی",
          education: "کارشناسی ارشد مهندسی نرم‌افزار",
          bio: "مدیر آموزشگاه فناوری و زبان آتیه",
          platformRole: "none",
        },
        {
          email: "owner-c@paramistech.ir",
          phone: "09123334001",
          passwordHash,
          fullName: "نیلوفر تهرانی",
          education: "DBA مدیریت استراتژیک منابع انسانی",
          bio: "معاون آموزش و توسعه سازمان رادمان",
          platformRole: "none",
        },
        {
          email: "instructor@paramistech.ir",
          phone: "09121112002",
          passwordHash,
          fullName: "استاد امیرحسین نوری",
          education: "کارشناسی ارشد یادگیری ماشین و مهندسی وب",
          bio: "مدرس ارشد سیستم‌های هوشمند و معماری Fullstack (عضو چند سازمان)",
          platformRole: "none",
        },
        {
          email: "instructor-c@paramistech.ir",
          phone: "09123334002",
          passwordHash,
          fullName: "دکتر فرهاد شریفی",
          education: "دکترای مدیریت فناوری",
          bio: "مشاور و مدرس مدیریت محصول و تحول دیجیتال",
          platformRole: "none",
        },
        {
          email: "ta-a@paramistech.ir",
          phone: "09121112003",
          passwordHash,
          fullName: "پویا حسینی",
          education: "کارشناسی مهندسی کامپیوتر",
          bio: "دستیار آموزشی دپارتمان هوش مصنوعی",
          platformRole: "none",
        },
        {
          email: "student-a@paramistech.ir",
          phone: "09121112010",
          passwordHash,
          fullName: "مریم رضایی",
          education: "کارشناسی مهندسی کامپیوتر",
          bio: "دانشجوی دوره جامع هوش مصنوعی و مهندسی سیستم‌ها",
          platformRole: "none",
        },
        {
          email: "student-a2@paramistech.ir",
          phone: "09121112011",
          passwordHash,
          fullName: "علی موسوی",
          education: "کارشناسی علوم داده",
          bio: "پژوهشگر پردازش زبان طبیعی فارسی",
          platformRole: "none",
        },
        {
          email: "student-a3@paramistech.ir",
          phone: "09121112012",
          passwordHash,
          fullName: "هانیه کاظمی",
          education: "کارشناسی مهندسی صنایع",
          bio: "تحلیلگر داده و علاقه‌مند به سیستم‌های توصیه‌گر",
          platformRole: "none",
        },
        {
          email: "student-b@paramistech.ir",
          phone: "09122223010",
          passwordHash,
          fullName: "سینا احمدی",
          education: "کارشناسی فناوری اطلاعات",
          bio: "دانشجوی بوت‌کمپ Next.js و TypeScript",
          platformRole: "none",
        },
        {
          email: "student-c@paramistech.ir",
          phone: "09123334010",
          passwordHash,
          fullName: "شیدا مرادی",
          education: "کارشناسی ارشد MBA",
          bio: "مدیر محصول شرکت رادمان",
          platformRole: "none",
        },
      ])
      .returning();

    // Memberships (Demonstrates multi-tenant membership with independent per-tenant roles!)
    await db.insert(memberships).values([
      // Tenant A
      { tenantId: tenantA.id, userId: ownerA.id, role: "org_owner", status: "active" },
      { tenantId: tenantA.id, userId: instructorMain.id, role: "instructor", status: "active" },
      { tenantId: tenantA.id, userId: taA.id, role: "teaching_assistant", status: "active" },
      { tenantId: tenantA.id, userId: studentA.id, role: "student", status: "active" },
      { tenantId: tenantA.id, userId: studentA2.id, role: "student", status: "active" },
      { tenantId: tenantA.id, userId: studentA3.id, role: "student", status: "active" },
      // Tenant B
      { tenantId: tenantB.id, userId: ownerB.id, role: "org_owner", status: "active" },
      { tenantId: tenantB.id, userId: instructorMain.id, role: "instructor", status: "active" }, // Multi-tenant user!
      { tenantId: tenantB.id, userId: studentB.id, role: "student", status: "active" },
      // Tenant C
      { tenantId: tenantC.id, userId: ownerC.id, role: "org_owner", status: "active" },
      { tenantId: tenantC.id, userId: instructorC.id, role: "instructor", status: "active" },
      { tenantId: tenantC.id, userId: studentC.id, role: "student", status: "active" },
      { tenantId: tenantC.id, userId: studentA.id, role: "guest", status: "active" }, // Different role in Tenant C!
    ]);

    // Departments
    const [deptAi, deptCloud, deptWeb, deptBiz] = await db
      .insert(departments)
      .values([
        { tenantId: tenantA.id, code: "AI", name: "دپارتمان هوش مصنوعی و داده", description: "یادگیری عمیق، LLM و تحلیل داده" },
        { tenantId: tenantA.id, code: "SYS", name: "دپارتمان مهندسی نرم‌افزار", description: "معماری ابری و SaaS" },
        { tenantId: tenantB.id, code: "WEB", name: "دپارتمان توسعه وب", description: "فرانت‌اند و فول‌استک مدرن" },
        { tenantId: tenantC.id, code: "EXEC", name: "دپارتمان مدیریت و رهبری", description: "دوره‌های ویژه مدیران سازمانی" },
      ])
      .returning();

    // Courses (Tenant-scoped)
    const [courseAi, courseSaas, courseWeb, courseBiz] = await db
      .insert(courses)
      .values([
        {
          tenantId: tenantA.id,
          departmentId: deptAi.id,
          code: "AI-101",
          title: "یادگیری ماشین کاربردی و مدل‌های زبانی بزرگ (LLM)",
          description: "دوره جامع از مبانی الگوریتم‌های یادگیری ماشین تا پیاده‌سازی RAG، عامل‌های هوشمند و استقرار در محیط تولید با تمرکز بر زبان فارسی.",
          coverImage: "/images/course-ai.jpg",
          leadInstructorId: instructorMain.id,
          status: "published",
          startDate: new Date(now - 20 * day),
          endDate: new Date(now + 45 * day),
          prerequisites: "آشنایی پایه با پایتون و جبر خطی",
          progressPercent: 64,
          syllabusJson: [
            { order: 1, title: "مبانی یادگیری ماشین و پیش‌پردازش داده", topics: ["رگرسیون و طبقه‌بندی", "ارزیابی مدل‌ها", "جلوگیری از بیش‌برازش"], durationHours: 8 },
            { order: 2, title: "معماری شبکه‌های عصبی و ترنسفورمرها", topics: ["مکانیزم توجه (Attention)", "توکن‌سازی متون فارسی", "تنظیم دقیق مدل‌ها"], durationHours: 12 },
            { order: 3, title: "طراحی سیستم‌های RAG و AI Gateway", topics: ["پایگاه داده برداری", "جست‌وجوی معنایی", "معماری چندارائه‌دهنده‌ای"], durationHours: 10 },
          ],
        },
        {
          tenantId: tenantA.id,
          departmentId: deptCloud.id,
          code: "SYS-204",
          title: "معماری نرم‌افزارهای ابری و Multi-Tenant SaaS",
          description: "اصول طراحی پلتفرم‌های چندسازمانی مقیاس‌پذیر، جداسازی داده‌ها با PostgreSQL RLS، کنترل دسترسی RBAC و مدیریت ظرفیت.",
          coverImage: "/images/course-web.jpg",
          leadInstructorId: instructorMain.id,
          status: "published",
          startDate: new Date(now - 10 * day),
          endDate: new Date(now + 60 * day),
          prerequisites: "تجربه کار با PostgreSQL و توسعه API",
          progressPercent: 42,
          syllabusJson: [
            { order: 1, title: "الگوهای Multi-Tenancy و تفکیک داده", topics: ["Row-Level Security", "طراحی کلیدهای مرکب", "مدیریت زیردامنه"], durationHours: 6 },
            { order: 2, title: "سیستم اشتراک و Entitlements مرکزی", topics: ["سهمیه‌بندی منابع", "زمان‌بندی ظرفیت", "لاگ‌های حسابرسی"], durationHours: 8 },
          ],
        },
        {
          tenantId: tenantB.id,
          departmentId: deptWeb.id,
          code: "WEB-301",
          title: "بوت‌کمپ حرفه‌ای Next.js و TypeScript پیشرفته",
          description: "ساخت اپلیکیشن‌های وب مدرن، سریع و راست‌به‌چپ فارسی با App Router، Tailwind CSS و معماری امن سمت سرور.",
          coverImage: "/images/course-web.jpg",
          leadInstructorId: instructorMain.id,
          status: "published",
          startDate: new Date(now - 14 * day),
          endDate: new Date(now + 50 * day),
          prerequisites: "تسلط متوسط به JavaScript و React",
          progressPercent: 55,
          syllabusJson: [
            { order: 1, title: "معماری Server Components و مسیریابی", topics: ["App Router", "کش و رندرینگ", "احراز هویت امن"], durationHours: 10 },
            { order: 2, title: "طراحی رابط کاربری فارسی RTL استاندارد", topics: ["تایپوگرافی وزیرمتن", "Logical Properties", "دسترس‌پذیری"], durationHours: 6 },
          ],
        },
        {
          tenantId: tenantC.id,
          departmentId: deptBiz.id,
          code: "EXEC-501",
          title: "مدیریت محصول دیجیتال و رهبری تیم‌های چابک",
          description: "تدوین سند جامع محصول (PRD)، نقشه راه MVP، مدل‌سازی درآمدی SaaS و هدایت تیم‌های فنی در سازمان‌های بزرگ.",
          coverImage: "/images/course-business.jpg",
          leadInstructorId: instructorC.id,
          status: "published",
          startDate: new Date(now - 7 * day),
          endDate: new Date(now + 70 * day),
          prerequisites: "حداقل ۲ سال سابقه کاری در تیم‌های محصول یا فناوری",
          progressPercent: 30,
          syllabusJson: [
            { order: 1, title: "کشف محصول و نگارش PRD اجرایی", topics: ["ارزش پیشنهادی", "شاخص‌های موفقیت", "اولویت‌بندی MVP"], durationHours: 8 },
            { order: 2, title: "اقتصاد SaaS و استراتژی قیمت‌گذاری", topics: ["طراحی پلن‌ها", "حفظ مشتری", "تحلیل داده‌های رشد"], durationHours: 8 },
          ],
        },
      ])
      .returning();

    // Executive Classes (Multiple classes per course supported!)
    const [classAiMorning, classAiEvening, classSaas, classWeb, classBiz] = await db
      .insert(classes)
      .values([
        {
          tenantId: tenantA.id,
          courseId: courseAi.id,
          code: "AI101-G1",
          title: "کلاس هوش مصنوعی — گروه عصر (بهار ۱۴۰۵)",
          instructorId: instructorMain.id,
          capacity: 50,
          scheduleLabel: "شنبه‌ها و دوشنبه‌ها ۱۸:۰۰ تا ۱۹:۳۰",
          termName: "ترم بهار ۱۴۰۵",
          allowEarlyJoinMinutes: 15,
          status: "active",
        },
        {
          tenantId: tenantA.id,
          courseId: courseAi.id,
          code: "AI101-G2",
          title: "کلاس هوش مصنوعی — گروه آخر هفته",
          instructorId: instructorMain.id,
          capacity: 40,
          scheduleLabel: "پنج‌شنبه‌ها ۱۰:۰۰ تا ۱۳:۰۰",
          termName: "ترم بهار ۱۴۰۵",
          allowEarlyJoinMinutes: 15,
          status: "active",
        },
        {
          tenantId: tenantA.id,
          courseId: courseSaas.id,
          code: "SYS204-G1",
          title: "کلاس معماری SaaS — گروه ویژه مهندسان",
          instructorId: instructorMain.id,
          capacity: 50,
          scheduleLabel: "یکشنبه‌ها و سه‌شنبه‌ها ۱۹:۰۰ تا ۲۰:۳۰",
          termName: "ترم بهار ۱۴۰۵",
          allowEarlyJoinMinutes: 10,
          status: "active",
        },
        {
          tenantId: tenantB.id,
          courseId: courseWeb.id,
          code: "WEB301-A",
          title: "کلاس بوت‌کمپ Next.js — گروه آلفا",
          instructorId: instructorMain.id,
          capacity: 50,
          scheduleLabel: "شنبه‌ها و چهارشنبه‌ها ۱۷:۳۰ تا ۱۹:۰۰",
          termName: "ترم بهار ۱۴۰۵",
          allowEarlyJoinMinutes: 15,
          status: "active",
        },
        {
          tenantId: tenantC.id,
          courseId: courseBiz.id,
          code: "EXEC501-C1",
          title: "کلاس مدیریت محصول سازمانی — کوهورت ۱",
          instructorId: instructorC.id,
          capacity: 50,
          scheduleLabel: "دوشنبه‌ها ۱۶:۰۰ تا ۱۸:۰۰",
          termName: "ترم بهار ۱۴۰۵",
          allowEarlyJoinMinutes: 10,
          status: "active",
        },
      ])
      .returning();

    // Enrollments
    await db.insert(enrollments).values([
      { tenantId: tenantA.id, classId: classAiMorning.id, userId: studentA.id, role: "student" },
      { tenantId: tenantA.id, classId: classAiMorning.id, userId: studentA2.id, role: "student" },
      { tenantId: tenantA.id, classId: classAiMorning.id, userId: studentA3.id, role: "student" },
      { tenantId: tenantA.id, classId: classAiMorning.id, userId: taA.id, role: "teaching_assistant" },
      { tenantId: tenantA.id, classId: classSaas.id, userId: studentA.id, role: "student" },
      { tenantId: tenantA.id, classId: classSaas.id, userId: studentA2.id, role: "student" },
      { tenantId: tenantA.id, classId: classAiEvening.id, userId: studentA3.id, role: "student" },
      { tenantId: tenantB.id, classId: classWeb.id, userId: studentB.id, role: "student" },
      { tenantId: tenantC.id, classId: classBiz.id, userId: studentC.id, role: "student" },
    ]);

    // Class Sessions (2 LIVE out of 3 global platform slots, leaving 1 open slot to test starting 3rd & blocking 4th!)
    const [sessALive, sessASched1, sessASched2, sessAEnded1, sessAEnded2, sessBLive, sessCSched] =
      await db
        .insert(classSessions)
        .values([
          {
            tenantId: tenantA.id,
            classId: classAiMorning.id,
            instructorId: instructorMain.id,
            title: "جلسه ۶: معماری ترنسفورمرها و پیاده‌سازی RAG فارسی",
            description: "بررسی عملی بازیابی اطلاعات معنایی روی اسناد آموزشی فارسی با BigBlueButton و اشتراک صفحه.",
            scheduledStartAt: new Date(now - 35 * 60 * 1000),
            durationMinutes: 90,
            status: "live",
            maxParticipants: 50,
            currentParticipants: 0,
            simulatedParticipants: 34,
            peakParticipants: 37,
            recordingEnabled: true,
            waitingRoomEnabled: false,
            bbbMeetingId: "prm-academya-live0192837465",
            bbbModeratorSecret: "mod-seed-a1-secret",
            bbbAttendeeSecret: "att-seed-a1-secret",
            bbbNode: "bbb-node-01.paramistech.ir",
            actualStartAt: new Date(now - 33 * 60 * 1000),
          },
          {
            tenantId: tenantA.id,
            classId: classSaas.id,
            instructorId: instructorMain.id,
            title: "جلسه ۴: پیاده‌سازی PostgreSQL RLS و جداسازی سازمان‌ها",
            description: "کارگاه عملی نوشتن سیاست‌های امنیتی سطح ردیف و تست نفوذ بین سازمانی.",
            scheduledStartAt: new Date(now + 2 * hour),
            durationMinutes: 90,
            status: "scheduled",
            maxParticipants: 50,
            currentParticipants: 0,
            simulatedParticipants: 0,
            peakParticipants: 0,
            recordingEnabled: true,
            waitingRoomEnabled: true,
            bbbMeetingId: "prm-academya-sched0284756192",
            bbbModeratorSecret: "mod-seed-a2-secret",
            bbbAttendeeSecret: "att-seed-a2-secret",
            bbbNode: "bbb-node-01.paramistech.ir",
          },
          {
            tenantId: tenantA.id,
            classId: classAiEvening.id,
            instructorId: instructorMain.id,
            title: "جلسه ۳: بهینه‌سازی مدل‌های یادگیری عمیق",
            description: "مرور الگوریتم‌های بهینه‌سازی AdamW، زمان‌بندی نرخ یادگیری و رفع اشکال پروژه.",
            scheduledStartAt: new Date(now + 2 * day),
            durationMinutes: 120,
            status: "scheduled",
            maxParticipants: 40,
            currentParticipants: 0,
            simulatedParticipants: 0,
            peakParticipants: 0,
            recordingEnabled: true,
            waitingRoomEnabled: false,
            bbbMeetingId: "prm-academya-sched0399887766",
            bbbModeratorSecret: "mod-seed-a3-secret",
            bbbAttendeeSecret: "att-seed-a3-secret",
            bbbNode: "bbb-node-01.paramistech.ir",
          },
          {
            tenantId: tenantA.id,
            classId: classAiMorning.id,
            instructorId: instructorMain.id,
            title: "جلسه ۵: توکن‌سازی و پردازش متن فارسی",
            description: "مقایسه توکنایزرهای BPE و SentencePiece روی پیکره‌های فارسی.",
            scheduledStartAt: new Date(now - 3 * day),
            durationMinutes: 90,
            status: "ended",
            maxParticipants: 50,
            currentParticipants: 0,
            simulatedParticipants: 0,
            peakParticipants: 46,
            recordingEnabled: true,
            waitingRoomEnabled: false,
            bbbMeetingId: "prm-academya-end0511223344",
            bbbModeratorSecret: "mod-seed-a4-secret",
            bbbAttendeeSecret: "att-seed-a4-secret",
            actualStartAt: new Date(now - 3 * day),
            actualEndAt: new Date(now - 3 * day + 92 * 60 * 1000),
          },
          {
            tenantId: tenantA.id,
            classId: classSaas.id,
            instructorId: instructorMain.id,
            title: "جلسه ۳: طراحی سیستم Entitlements و کنترل ظرفیت",
            description: "الگوهای سهمیه‌بندی مرکزی در سیستم‌های SaaS و قفل‌های تراکنشی.",
            scheduledStartAt: new Date(now - 1 * day),
            durationMinutes: 90,
            status: "ended",
            maxParticipants: 50,
            currentParticipants: 0,
            simulatedParticipants: 0,
            peakParticipants: 39,
            recordingEnabled: true,
            waitingRoomEnabled: false,
            bbbMeetingId: "prm-academya-end0355667788",
            bbbModeratorSecret: "mod-seed-a5-secret",
            bbbAttendeeSecret: "att-seed-a5-secret",
            actualStartAt: new Date(now - 1 * day),
            actualEndAt: new Date(now - 1 * day + 88 * 60 * 1000),
          },
          {
            tenantId: tenantB.id,
            classId: classWeb.id,
            instructorId: instructorMain.id,
            title: "جلسه ۵: طراحی داشبورد راست‌به‌چپ با Next.js و Tailwind",
            description: "پیاده‌سازی لایه‌بندی واکنش‌گرا، تایپوگرافی فارسی و تعامل با API.",
            scheduledStartAt: new Date(now - 20 * 60 * 1000),
            durationMinutes: 90,
            status: "live",
            maxParticipants: 50,
            currentParticipants: 0,
            simulatedParticipants: 22,
            peakParticipants: 24,
            recordingEnabled: true,
            waitingRoomEnabled: true,
            bbbMeetingId: "prm-academyb-live0987654321",
            bbbModeratorSecret: "mod-seed-b1-secret",
            bbbAttendeeSecret: "att-seed-b1-secret",
            actualStartAt: new Date(now - 18 * 60 * 1000),
          },
          {
            tenantId: tenantC.id,
            classId: classBiz.id,
            instructorId: instructorC.id,
            title: "جلسه ۲: تدوین نقشه راه محصول و معیارهای پذیرش MVP",
            description: "کارگاه تعاملی تدوین OKR، تحلیل ریسک و تعیین اولویت‌های انتشار.",
            scheduledStartAt: new Date(now + 4 * hour),
            durationMinutes: 120,
            status: "scheduled",
            maxParticipants: 50,
            currentParticipants: 0,
            simulatedParticipants: 0,
            peakParticipants: 0,
            recordingEnabled: true,
            waitingRoomEnabled: true,
            bbbMeetingId: "prm-academyc-sched0443322110",
            bbbModeratorSecret: "mod-seed-c1-secret",
            bbbAttendeeSecret: "att-seed-c1-secret",
          },
        ])
        .returning();

    void sessASched1;
    void sessASched2;
    void sessCSched;

    // Recordings
    await db.insert(recordings).values([
      {
        tenantId: tenantA.id,
        sessionId: sessAEnded1.id,
        classId: classAiMorning.id,
        bbbRecordId: "rec-prm-academya-05-8821",
        title: "ضبط کامل جلسه ۵: توکن‌سازی و پردازش متن فارسی",
        status: "ready",
        durationMinutes: 92,
        sizeMb: 485,
        playbackFormat: "presentation",
        published: true,
        summaryText: "در این جلسه نحوه عملکرد توکنایزرها در متون فارسی، نرمال‌سازی نیم‌فاصله و کاهش طول دنباله توکن‌ها با مثال‌های عملی بررسی شد.",
      },
      {
        tenantId: tenantA.id,
        sessionId: sessAEnded2.id,
        classId: classSaas.id,
        bbbRecordId: "rec-prm-academya-03-9940",
        title: "ضبط کامل جلسه ۳: طراحی سیستم Entitlements و کنترل ظرفیت",
        status: "processing",
        durationMinutes: 88,
        sizeMb: 412,
        playbackFormat: "presentation",
        published: true,
        summaryText: "در حال پردازش اسلایدها، رویدادهای تخته هوشمند و همگام‌سازی صوت جلسه در صف Worker.",
      },
      {
        tenantId: tenantB.id,
        sessionId: sessBLive.id,
        classId: classWeb.id,
        bbbRecordId: "rec-prm-academyb-04-7712",
        title: "آرشیو جلسه قبل: مبانی Server Components در Next.js",
        status: "ready",
        durationMinutes: 85,
        sizeMb: 390,
        playbackFormat: "presentation",
        published: true,
        summaryText: "مقایسه رندرینگ سمت سرور و کلاینت و مدیریت ایمن کوکی‌های نشست.",
      },
    ]);

    // Attendance Records
    await db.insert(attendanceRecords).values([
      {
        tenantId: tenantA.id,
        sessionId: sessAEnded1.id,
        classId: classAiMorning.id,
        userId: studentA.id,
        status: "present",
        firstJoinAt: new Date(now - 3 * day + 2 * 60 * 1000),
        lastLeaveAt: new Date(now - 3 * day + 90 * 60 * 1000),
        totalMinutes: 88,
        attendancePercent: 98,
        joinCount: 1,
        lateMinutes: 0,
      },
      {
        tenantId: tenantA.id,
        sessionId: sessAEnded1.id,
        classId: classAiMorning.id,
        userId: studentA2.id,
        status: "late",
        firstJoinAt: new Date(now - 3 * day + 16 * 60 * 1000),
        lastLeaveAt: new Date(now - 3 * day + 89 * 60 * 1000),
        totalMinutes: 73,
        attendancePercent: 81,
        joinCount: 2,
        lateMinutes: 16,
      },
      {
        tenantId: tenantA.id,
        sessionId: sessAEnded1.id,
        classId: classAiMorning.id,
        userId: studentA3.id,
        status: "excused",
        totalMinutes: 0,
        attendancePercent: 0,
        joinCount: 0,
        absenceReason: "مأموریت اداری با تأیید مدیر آموزش",
        adjustedBy: instructorMain.id,
      },
      {
        tenantId: tenantA.id,
        sessionId: sessAEnded2.id,
        classId: classSaas.id,
        userId: studentA.id,
        status: "present",
        firstJoinAt: new Date(now - 1 * day),
        lastLeaveAt: new Date(now - 1 * day + 85 * 60 * 1000),
        totalMinutes: 85,
        attendancePercent: 94,
        joinCount: 1,
      },
      {
        tenantId: tenantA.id,
        sessionId: sessALive.id,
        classId: classAiMorning.id,
        userId: studentA2.id,
        status: "present",
        firstJoinAt: new Date(now - 30 * 60 * 1000),
        totalMinutes: 30,
        attendancePercent: 33,
        joinCount: 1,
        isCurrentlyInRoom: false,
      },
      {
        tenantId: tenantB.id,
        sessionId: sessBLive.id,
        classId: classWeb.id,
        userId: studentB.id,
        status: "present",
        firstJoinAt: new Date(now - 17 * 60 * 1000),
        totalMinutes: 17,
        attendancePercent: 19,
        joinCount: 1,
      },
    ]);

    // Learning Materials (Accessible even if BBB goes offline!)
    await db.insert(materials).values([
      {
        tenantId: tenantA.id,
        courseId: courseAi.id,
        classId: classAiMorning.id,
        uploadedBy: instructorMain.id,
        title: "جزوه جامع معماری ترنسفورمرها و مکانیزم توجه (نسخه فارسی)",
        description: "فصل دوم دوره به همراه نمودارهای برداری و مثال‌های پایتون",
        category: "pdf",
        moduleOrder: 2,
        fileSizeMb: 14.5,
        storageKey: `tenants/${tenantA.id}/materials/transformers-fa.pdf`,
        contentBody:
          "معماری Transformer با جایگزینی لایه‌های بازگشتی با مکانیزم Self-Attention امکان پردازش موازی توالی‌ها و درک وابستگی‌های بلندمدت را فراهم می‌کند. در زبان فارسی، نرمال‌سازی حروف عربی/فارسی، مدیریت نیم‌فاصله و انتخاب اندازه مناسب واژگان توکنایزر نقش حیاتی در کیفیت خروجی و کاهش هزینه توکن دارد.",
        allowDownload: true,
        isPublished: true,
      },
      {
        tenantId: tenantA.id,
        courseId: courseAi.id,
        classId: classAiMorning.id,
        uploadedBy: instructorMain.id,
        title: "اسلایدهای جلسه ۶: پیاده‌سازی سیستم RAG روی منابع آموزشی",
        description: "اسلایدهای ارائه شده در کلاس زنده شامل معماری Chunking و Reranking",
        category: "slides",
        moduleOrder: 3,
        fileSizeMb: 28.2,
        storageKey: `tenants/${tenantA.id}/materials/rag-slides-s6.pptx`,
        contentBody:
          "مراحل طراحی RAG: ۱) استخراج متن و تقسیم‌بندی معنایی اسناد PDF ۲) تولید بردارهای Embedding چندزبانه ۳) ذخیره‌سازی در پایگاه داده برداری با جداسازی tenant_id ۴) بازیابی مرتبط‌ترین بخش‌ها و تولید پاسخ مستند به منبع.",
        allowDownload: true,
        isPublished: true,
      },
      {
        tenantId: tenantA.id,
        courseId: courseSaas.id,
        classId: classSaas.id,
        uploadedBy: instructorMain.id,
        title: "راهنمای عملی PostgreSQL Row-Level Security در SaaS",
        description: "چک‌لیست امنیتی OWASP برای جداسازی داده‌های چندسازمانی",
        category: "article",
        moduleOrder: 1,
        fileSizeMb: 2.1,
        storageKey: `tenants/${tenantA.id}/materials/rls-guide.md`,
        contentBody:
          "صرفاً افزودن ستون tenant_id کافی نیست. در معماری دفاع در عمق، علاوه بر بررسی عضویت و نقش کاربر در لایه Backend، سیاست‌های RLS در PostgreSQL از بروز خطاهای سهوی برنامه‌نویسی و نشت داده بین سازمان‌ها جلوگیری می‌کنند.",
        allowDownload: false,
        isPublished: true,
      },
      {
        tenantId: tenantB.id,
        courseId: courseWeb.id,
        classId: classWeb.id,
        uploadedBy: instructorMain.id,
        title: "جزوه اصول تایپوگرافی و طراحی RTL در Next.js",
        description: "الگوهای استاندارد طراحی رابط کاربری فارسی با Tailwind CSS v4",
        category: "pdf",
        moduleOrder: 2,
        fileSizeMb: 9.4,
        storageKey: `tenants/${tenantB.id}/materials/rtl-guide.pdf`,
        contentBody: "استفاده از ویژگی‌های منطقی CSS مانند ms، me، ps، pe و تنظیم dir=rtl به همراه فونت Vazirmatn باعث می‌شود تجربه کاربری در زبان فارسی طبیعی، خوانا و منسجم باشد.",
        allowDownload: true,
        isPublished: true,
      },
      {
        tenantId: tenantC.id,
        courseId: courseBiz.id,
        classId: classBiz.id,
        uploadedBy: instructorC.id,
        title: "قالب استاندارد سند جامع محصول (PRD Template)",
        description: "ساختار پیشنهادی برای تدوین نیازمندی‌های محصولات سازمانی و SaaS",
        category: "pdf",
        moduleOrder: 1,
        fileSizeMb: 6.0,
        storageKey: `tenants/${tenantC.id}/materials/prd-template.pdf`,
        contentBody: "سند PRD شامل چشم‌انداز محصول، ارزش پیشنهادی، معماری Multi-Tenancy، نقش‌ها، ماژول‌ها، الزامات امنیتی و معیارهای پذیرش MVP است.",
        allowDownload: false,
        isPublished: true,
      },
    ]);

    // Assignments & Submissions
    const [asgn1, asgn2, asgnB] = await db
      .insert(assignments)
      .values([
        {
          tenantId: tenantA.id,
          classId: classAiMorning.id,
          courseId: courseAi.id,
          createdBy: instructorMain.id,
          title: "تمرین ۲: نرمال‌سازی و مقایسه توکنایزرهای فارسی",
          description: "یک متن آموزشی ۵۰۰ کلمه‌ای فارسی انتخاب کرده و خروجی دو توکنایزر مختلف را از نظر تعداد توکن و حفظ نیم‌فاصله مقایسه کنید.",
          dueAt: new Date(now - 1 * day),
          maxScore: 20,
          weightPercent: 30,
          allowResubmission: true,
          status: "published",
        },
        {
          tenantId: tenantA.id,
          classId: classAiMorning.id,
          courseId: courseAi.id,
          createdBy: instructorMain.id,
          title: "پروژه میان‌ترم: طراحی پایپ‌لاین RAG برای جزوه‌های درسی",
          description: "معماری سیستم پرسش‌وپاسخ مبتنی بر منابع درسی را با رعایت جداسازی tenant_id طراحی و گزارش فنی آن را ارسال نمایید.",
          dueAt: new Date(now + 4 * day),
          maxScore: 20,
          weightPercent: 30,
          allowResubmission: true,
          status: "published",
        },
        {
          tenantId: tenantB.id,
          classId: classWeb.id,
          courseId: courseWeb.id,
          createdBy: instructorMain.id,
          title: "تمرین عملی: ساخت صفحه داشبورد دانشجو (RTL)",
          description: "یک داشبورد واکنش‌گرا با فونت وزیرمتن طراحی کنید که کلاس امروز، تکالیف پیش‌رو و درصد پیشرفت را نمایش دهد.",
          dueAt: new Date(now + 3 * day),
          maxScore: 20,
          weightPercent: 40,
          allowResubmission: true,
          status: "published",
        },
      ])
      .returning();

    await db.insert(submissions).values([
      {
        tenantId: tenantA.id,
        assignmentId: asgn1.id,
        studentId: studentA.id,
        answerText: "مقایسه کامل بین توکنایزرهای BPE و Unigram روی پیکره متون علمی فارسی انجام شد. پس از نرمال‌سازی نیم‌فاصله، میانگین تعداد توکن‌ها ۲۳٪ کاهش یافت.",
        attachmentName: "maryam-rezaei-tokenizer-report.pdf",
        score: 18.5,
        feedback: "تحلیل بسیار دقیق و مستند! نمودارهای مقایسه سرعت و دقت عالی بود.",
        status: "graded",
        submittedAt: new Date(now - 2 * day),
        gradedAt: new Date(now - 12 * hour),
        gradedBy: instructorMain.id,
      },
      {
        tenantId: tenantA.id,
        assignmentId: asgn1.id,
        studentId: studentA2.id,
        answerText: "پیاده‌سازی اسکریپت نرمال‌سازی و ارزیابی روی ۳۰۰ سند فارسی تکمیل و پیوست شد.",
        attachmentName: "ali-mousavi-nlp.pdf",
        status: "submitted",
        submittedAt: new Date(now - 20 * hour),
      },
      {
        tenantId: tenantA.id,
        assignmentId: asgn2.id,
        studentId: studentA2.id,
        answerText: "طرح اولیه سیستم RAG با فیلتر متادیتای tenant_id و Chunking ۵۱۲ توکنی ارسال شد.",
        attachmentName: "rag-proposal-v1.pdf",
        status: "submitted",
        submittedAt: new Date(now - 4 * hour),
      },
      {
        tenantId: tenantB.id,
        assignmentId: asgnB.id,
        studentId: studentB.id,
        answerText: "نسخه اولیه داشبورد با Tailwind CSS v4 و پشتیبانی کامل موبایل آماده شد.",
        attachmentName: "dashboard-rtl.zip",
        score: 17.5,
        feedback: "ساختار بسیار تمیز و خوانا. پیشنهاد می‌شود تضاد رنگی کارت وضعیت‌ها کمی بیشتر شود.",
        status: "graded",
        submittedAt: new Date(now - 1 * day),
        gradedAt: new Date(now - 6 * hour),
        gradedBy: instructorMain.id,
      },
    ]);

    // Exams & Attempts (Multi-type: MCQ, True/False, Fill Blank, Descriptive)
    const [examAi, examSaas] = await db
      .insert(exams)
      .values([
        {
          tenantId: tenantA.id,
          classId: classAiMorning.id,
          courseId: courseAi.id,
          createdBy: instructorMain.id,
          title: "آزمون میان‌ترم: مبانی یادگیری ماشین و معماری ترنسفورمر",
          description: "شامل سؤالات تستی، صحیح/غلط، جای خالی و تشریحی. نمره سؤالات عینی به‌صورت خودکار محاسبه می‌شود.",
          durationMinutes: 30,
          maxAttempts: 2,
          maxScore: 20,
          weightPercent: 40,
          shuffleQuestions: false,
          startsAt: new Date(now - 2 * day),
          endsAt: new Date(now + 10 * day),
          status: "published",
          questionsJson: [
            {
              id: "q1",
              type: "mcq",
              prompt: "کدام سازوکار در معماری Transformer امکان مدل‌سازی وابستگی‌های بلندمدت به‌صورت موازی را فراهم می‌کند؟",
              options: ["Self-Attention", "Max Pooling", "Dropout", "Batch Normalization"],
              correctAnswer: "Self-Attention",
              points: 5,
            },
            {
              id: "q2",
              type: "true_false",
              prompt: "در سیستم‌های چندسازمانی RAG، فیلتر کردن داده‌ها براساس tenant_id هنگام جست‌وجوی برداری الزامی است.",
              options: ["صحیح", "غلط"],
              correctAnswer: "صحیح",
              points: 5,
            },
            {
              id: "q3",
              type: "fill_blank",
              prompt: "برای جلوگیری از بیش‌برازش (Overfitting) در شبکه‌های عصبی، معمولاً از تکنیک ______ یا Regularization استفاده می‌شود.",
              correctAnswer: "dropout",
              points: 5,
            },
            {
              id: "q4",
              type: "mcq",
              prompt: "مهم‌ترین مزیت نرمال‌سازی نیم‌فاصله و حروف در متون فارسی پیش از توکن‌سازی چیست؟",
              options: [
                "کاهش تعداد توکن‌های اضافی و بهبود کیفیت معنایی",
                "افزایش حجم فایل ورودی",
                "حذف تمام افعال جمله",
                "غیرفعال کردن لایه Embedding",
              ],
              correctAnswer: "کاهش تعداد توکن‌های اضافی و بهبود کیفیت معنایی",
              points: 5,
            },
          ],
        },
        {
          tenantId: tenantA.id,
          classId: classSaas.id,
          courseId: courseSaas.id,
          createdBy: instructorMain.id,
          title: "کوئیز ۱: امنیت Multi-Tenancy و یکپارچه‌سازی BigBlueButton",
          description: "ارزیابی مفاهیم کلیدی جداسازی داده، امضای Checksum و کنترل ظرفیت.",
          durationMinutes: 20,
          maxAttempts: 3,
          maxScore: 20,
          weightPercent: 50,
          shuffleQuestions: false,
          startsAt: new Date(now - 1 * day),
          endsAt: new Date(now + 14 * day),
          status: "published",
          questionsJson: [
            {
              id: "sq1",
              type: "mcq",
              prompt: "کلید محرمانه (Shared Secret) سرویس BigBlueButton باید در کجا نگهداری شود؟",
              options: ["فقط در سمت سرور (Backend)", "در LocalStorage مرورگر", "در فایل‌های جاوااسکریپت Frontend", "در پارامتر URL صفحه"],
              correctAnswer: "فقط در سمت سرور (Backend)",
              points: 10,
            },
            {
              id: "sq2",
              type: "true_false",
              prompt: "نقش یک کاربر در سازمان A به‌طور خودکار در سازمان B نیز معتبر است.",
              options: ["صحیح", "غلط"],
              correctAnswer: "غلط",
              points: 10,
            },
          ],
        },
      ])
      .returning();

    await db.insert(examAttempts).values([
      {
        tenantId: tenantA.id,
        examId: examAi.id,
        studentId: studentA.id,
        answersJson: {
          q1: "Self-Attention",
          q2: "صحیح",
          q3: "dropout",
          q4: "کاهش تعداد توکن‌های اضافی و بهبود کیفیت معنایی",
        },
        score: 20,
        status: "graded",
        feedback: "پاسخ‌نامه کامل و بدون خطا — نمره کامل کسب شد.",
        startedAt: new Date(now - 1 * day),
        submittedAt: new Date(now - 1 * day + 18 * 60 * 1000),
      },
      {
        tenantId: tenantA.id,
        examId: examSaas.id,
        studentId: studentA2.id,
        answersJson: { sq1: "فقط در سمت سرور (Backend)", sq2: "غلط" },
        score: 20,
        status: "graded",
        feedback: "تسلط کامل بر اصول امنیتی SaaS.",
        startedAt: new Date(now - 12 * hour),
        submittedAt: new Date(now - 12 * hour + 9 * 60 * 1000),
      },
    ]);

    // Invoices
    await db.insert(invoices).values([
      {
        tenantId: tenantA.id,
        planId: proPlan.id,
        invoiceNumber: "INV-1405-1001",
        amountToman: 69000000,
        billingCycle: "yearly",
        status: "paid",
        description: "تمدید اشتراک سالانه پلن حرفه‌ای (Professional) — آکادمی هوش مصنوعی پارس",
        paidAt: new Date(now - 25 * day),
      },
      {
        tenantId: tenantB.id,
        planId: starterPlan.id,
        invoiceNumber: "INV-1405-1002",
        amountToman: 2900000,
        billingCycle: "monthly",
        status: "paid",
        description: "اشتراک ماهانه پلن شروع (Starter) — آموزشگاه آتیه",
        paidAt: new Date(now - 8 * day),
      },
      {
        tenantId: tenantC.id,
        planId: entPlan.id,
        invoiceNumber: "INV-1405-1003",
        amountToman: 149000000,
        billingCycle: "yearly",
        status: "paid",
        description: "اشتراک سالانه پلن سازمانی (Enterprise) — مرکز آموزش رادمان",
        paidAt: new Date(now - 45 * day),
      },
    ]);

    // Announcements & Notifications
    await db.insert(announcements).values([
      {
        tenantId: tenantA.id,
        authorId: ownerA.id,
        title: "شروع کلاس زنده جلسه ۶ یادگیری ماشین و RAG",
        body: "دانشجویان گرامی، جلسه ششم هم‌اکنون در اتاق هوشمند BigBlueButton در حال برگزاری است. از بخش کلاس‌های آنلاین وارد شوید.",
        targetRole: "all",
        pinned: true,
      },
      {
        tenantId: tenantA.id,
        authorId: instructorMain.id,
        title: "انتشار جزوه و اسلایدهای معماری ترنسفورمرها",
        body: "فایل PDF و اسلایدهای آموزشی در بخش محتوای آموزشی قرار گرفت و به‌صورت آفلاین نیز قابل مطالعه است.",
        targetRole: "student",
        pinned: false,
      },
    ]);

    await db.insert(notifications).values([
      {
        tenantId: tenantA.id,
        userId: studentA.id,
        title: "کلاس آنلاین شما آغاز شد",
        body: "جلسه ۶: معماری ترنسفورمرها و پیاده‌سازی RAG فارسی هم‌اکنون زنده است.",
        category: "session",
        channel: "in_app",
        linkUrl: "/app/sessions",
        isRead: false,
      },
      {
        tenantId: tenantA.id,
        userId: studentA.id,
        title: "نمره تمرین ۲ ثبت شد",
        body: "استاد امیرحسین نوری نمره ۱۸.۵ از ۲۰ را برای تمرین مقایسه توکنایزرها ثبت کرد.",
        category: "grade",
        channel: "in_app",
        linkUrl: "/app/grades",
        isRead: false,
      },
      {
        tenantId: tenantA.id,
        userId: studentA.id,
        title: "ضبط جلسه ۵ آماده پخش است",
        body: "فایل بازپخش کامل جلسه «توکن‌سازی و پردازش متن فارسی» در آرشیو قرار گرفت.",
        category: "recording",
        channel: "email",
        linkUrl: "/app/recordings",
        isRead: true,
      },
      {
        tenantId: tenantA.id,
        userId: instructorMain.id,
        title: "۲ پاسخ تکلیف جدید در انتظار تصحیح",
        body: "علی موسوی پاسخ تمرین ۲ و پروژه میان‌ترم را ارسال کرده است.",
        category: "assignment",
        channel: "in_app",
        linkUrl: "/app/assignments",
        isRead: false,
      },
      {
        tenantId: tenantA.id,
        userId: ownerA.id,
        title: "گزارش ظرفیت کلاس‌های زنده پلتفرم",
        body: "در حال حاضر ۲ از ۳ اتاق هم‌زمان پلتفرم فعال است و ۱ ظرفیت آزاد برای شروع کلاس جدید وجود دارد.",
        category: "system",
        channel: "in_app",
        linkUrl: "/app/sessions",
        isRead: false,
      },
      {
        tenantId: null,
        userId: superAdmin.id,
        title: "سلامت خوشه BigBlueButton تأیید شد",
        body: "نود bbb-node-01.paramistech.ir با ۲ جلسه زنده و ۵۶ شرکت‌کننده هم‌زمان در وضعیت پایدار قرار دارد.",
        category: "system",
        channel: "in_app",
        linkUrl: "/platform",
        isRead: false,
      },
    ]);

    // Audit Logs
    await db.insert(auditLogs).values([
      {
        tenantId: null,
        actorUserId: superAdmin.id,
        actorName: superAdmin.fullName,
        scope: "platform",
        action: "tenant.provisioned",
        resourceType: "tenant",
        resourceId: tenantA.id,
        detailsJson: { slug: "academy-a", plan: "professional" },
      },
      {
        tenantId: null,
        actorUserId: superAdmin.id,
        actorName: superAdmin.fullName,
        scope: "platform",
        action: "capacity.configured",
        resourceType: "system_settings",
        resourceId: "bbb_capacity",
        detailsJson: { maxConcurrentRooms: 3, maxParticipantsPerRoom: 50 },
      },
      {
        tenantId: tenantA.id,
        actorUserId: instructorMain.id,
        actorName: instructorMain.fullName,
        scope: "tenant",
        action: "session.started",
        resourceType: "class_session",
        resourceId: sessALive.id,
        detailsJson: { title: sessALive.title, bbbNode: sessALive.bbbNode },
      },
      {
        tenantId: tenantA.id,
        actorUserId: ownerA.id,
        actorName: ownerA.fullName,
        scope: "tenant",
        action: "tenant.branding_updated",
        resourceType: "tenant",
        resourceId: tenantA.id,
        detailsJson: { brandColor: "#4F46E5", timezone: "Asia/Tehran" },
      },
      {
        tenantId: tenantB.id,
        actorUserId: instructorMain.id,
        actorName: instructorMain.fullName,
        scope: "tenant",
        action: "session.started",
        resourceType: "class_session",
        resourceId: sessBLive.id,
        detailsJson: { title: sessBLive.title, bbbNode: sessBLive.bbbNode },
      },
    ]);
  }

  // 4. PRD Definition of Done / Readiness Checklist (Idempotent)
  const checklistItems = [
    { code: "t1", phase: "Phase 1 — SaaS Core", category: "tenants", title: "ساخت حداقل سه سازمان مستقل با فضای کاری مجزا", isCompleted: true, sortOrder: 1 },
    { code: "t2", phase: "Phase 1 — SaaS Core", category: "tenants", title: "ورود مستقل مدیر هر سازمان و تفکیک نقش Super Admin", isCompleted: true, sortOrder: 2 },
    { code: "t3", phase: "Phase 1 — SaaS Core", category: "tenants", title: "ساخت استاد و دانشجو و پشتیبانی از عضویت در چند سازمان", isCompleted: true, sortOrder: 3 },
    { code: "t4", phase: "Phase 1 — SaaS Core", category: "tenants", title: "جلوگیری از مشاهده اطلاعات سایر سازمان‌ها (Backend + PostgreSQL RLS)", isCompleted: true, sortOrder: 4 },
    { code: "t5", phase: "Phase 1 — SaaS Core", category: "tenants", title: "تغییر برندینگ، رنگ، سیاست‌ها و تنظیمات اختصاصی هر سازمان", isCompleted: true, sortOrder: 5 },
    { code: "a1", phase: "Phase 2 — Learning Core", category: "academic", title: "ساخت دوره آموزشی و تفکیک آن از کلاس‌های اجرایی", isCompleted: true, sortOrder: 6 },
    { code: "a2", phase: "Phase 2 — Learning Core", category: "academic", title: "تخصیص استاد و ثبت‌نام دانشجو در کلاس‌ها", isCompleted: true, sortOrder: 7 },
    { code: "a3", phase: "Phase 2 — Learning Core", category: "academic", title: "زمان‌بندی جلسات و انتشار محتوای آموزشی مستقل از BBB", isCompleted: true, sortOrder: 8 },
    { code: "a4", phase: "Phase 4 — Assessment", category: "academic", title: "ایجاد تکلیف، آزمون چندنوعی، تصحیح و کارنامه نمره", isCompleted: true, sortOrder: 9 },
    { code: "l1", phase: "Phase 3 — Live Classroom", category: "live_class", title: "کنترل مرکزی حداکثر ۳ جلسه هم‌زمان در سطح کل پلتفرم", isCompleted: true, sortOrder: 10 },
    { code: "l2", phase: "Phase 3 — Live Classroom", category: "live_class", title: "کنترل سقف ۵۰ شرکت‌کننده در هر جلسه و تست بار شبیه‌سازی", isCompleted: true, sortOrder: 11 },
    { code: "l3", phase: "Phase 3 — Live Classroom", category: "live_class", title: "ورود استاد (Moderator) و دانشجو (Attendee) با لینک امضاشده یک‌بارمصرف", isCompleted: true, sortOrder: 12 },
    { code: "l4", phase: "Phase 3 — Live Classroom", category: "live_class", title: "ثبت خودکار زمان ورود و خروج، تأخیر و درصد حضور و غیاب", isCompleted: true, sortOrder: 13 },
    { code: "l5", phase: "Phase 3 — Live Classroom", category: "live_class", title: "چرخه ضبط جلسه، همگام‌سازی و آزادسازی ظرفیت پس از پایان", isCompleted: true, sortOrder: 14 },
    { code: "s1", phase: "Phase 4 — Operations", category: "security_billing", title: "محدودیت پلن‌ها و محاسبه مصرف منابع از طریق Entitlements مرکزی", isCompleted: true, sortOrder: 15 },
    { code: "s2", phase: "Phase 4 — Operations", category: "security_billing", title: "ثبت تراکنش، فاکتور و تغییر اشتراک سازمان", isCompleted: true, sortOrder: 16 },
    { code: "s3", phase: "Phase 4 — Operations", category: "security_billing", title: "تست بار واقعی ۱۵۰ کاربر هم‌زمان روی سرور اختصاصی BBB تولید", isCompleted: false, sortOrder: 17 },
    { code: "s4", phase: "Phase 4 — Operations", category: "security_billing", title: "تست بازیابی نسخه پشتیبان خارجی (Restore Test — RPO 24h)", isCompleted: false, sortOrder: 18 },
  ];

  for (const item of checklistItems) {
    await db.insert(readinessChecklist).values(item).onConflictDoNothing({ target: readinessChecklist.code });
  }

  // 5. Apply PostgreSQL Row-Level Security defense-in-depth policies
  await applyTenantRlsPolicies();

  console.log("PARAMIS LMS seed and RLS policies applied successfully!");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
