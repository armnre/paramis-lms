import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
  uniqueIndex,
  index,
  bigint,
} from "drizzle-orm/pg-core";

export interface TenantPolicies {
  minAttendancePercent: number;
  lateThresholdMinutes: number;
  allowAssignmentResubmission: boolean;
  defaultRecordingEnabled: boolean;
  waitingRoomDefault: boolean;
  allowStudentDownload: boolean;
}

export interface TenantBranding {
  tagline?: string;
  welcomeMessage?: string;
  website?: string;
  supportEmail?: string;
  supportPhone?: string;
  secondaryColor?: string;
  coverImageUrl?: string;
  publicPortalEnabled?: boolean;
  showUpcomingSessions?: boolean;
  showPoweredBy?: boolean;
  embedButtonText?: string;
  embedButtonStyle?: "solid" | "outline" | "pill";
  allowedEmbedOrigins?: string[];
  instagram?: string;
  telegram?: string;
}

export type SessionAccessMode = "enrolled" | "guest" | "both";

export interface GuestField {
  key: string;
  label: string;
  type: "text" | "phone" | "email" | "number" | "select";
  required: boolean;
  options?: string[];
}

export interface SyllabusModule {
  order: number;
  title: string;
  topics: string[];
  durationHours: number;
}

export interface ExamQuestion {
  id: string;
  type: "mcq" | "true_false" | "fill_blank" | "descriptive";
  prompt: string;
  options?: string[];
  correctAnswer?: string;
  points: number;
}

// ==========================================
// 1. BILLING & PLANS (GLOBAL SAAS)
// ==========================================
export const plans = pgTable("plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(), // starter | professional | enterprise
  nameFa: text("name_fa").notNull(),
  subtitleFa: text("subtitle_fa").notNull(),
  descriptionFa: text("description_fa").notNull(),
  priceMonthlyToman: bigint("price_monthly_toman", { mode: "number" }).notNull().default(0),
  priceYearlyToman: bigint("price_yearly_toman", { mode: "number" }).notNull().default(0),
  maxUsers: integer("max_users").notNull().default(50),
  maxClasses: integer("max_classes").notNull().default(5),
  maxConcurrentRooms: integer("max_concurrent_rooms").notNull().default(1),
  maxParticipantsPerRoom: integer("max_participants_per_room").notNull().default(50),
  storageLimitGb: integer("storage_limit_gb").notNull().default(10),
  recordingEnabled: boolean("recording_enabled").notNull().default(true),
  customBranding: boolean("custom_branding").notNull().default(false),
  customDomain: boolean("custom_domain").notNull().default(false),
  aiGatewayEnabled: boolean("ai_gateway_enabled").notNull().default(false),
  featuresJson: jsonb("features_json").$type<string[]>().notNull().default([]),
  isPopular: boolean("is_popular").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ==========================================
// 2. TENANCY & ORGANIZATIONS
// ==========================================
export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(), // academy-a -> academy-a.lms.paramistech.ir
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    logoUrl: text("logo_url"),
    brandColor: text("brand_color").notNull().default("#4F46E5"),
    customDomain: text("custom_domain"),
    timezone: text("timezone").notNull().default("Asia/Tehran"),
    language: text("language").notNull().default("fa"),
    status: text("status").notNull().default("active"), // active | trial | suspended
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id),
    subscriptionStatus: text("subscription_status").notNull().default("active"), // active | trial | past_due | suspended | cancelled
    billingCycle: text("billing_cycle").notNull().default("monthly"), // monthly | yearly
    subscriptionStartsAt: timestamp("subscription_starts_at", { withTimezone: true }).defaultNow().notNull(),
    subscriptionEndsAt: timestamp("subscription_ends_at", { withTimezone: true }),
    storageUsedMb: integer("storage_used_mb").notNull().default(0),
    policiesJson: jsonb("policies_json")
      .$type<TenantPolicies>()
      .notNull()
      .default({
        minAttendancePercent: 75,
        lateThresholdMinutes: 10,
        allowAssignmentResubmission: true,
        defaultRecordingEnabled: true,
        waitingRoomDefault: false,
        allowStudentDownload: true,
      }),
    brandingJson: jsonb("branding_json").$type<TenantBranding>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("tenants_status_idx").on(table.status)]
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id),
    invoiceNumber: text("invoice_number").notNull().unique(),
    amountToman: bigint("amount_toman", { mode: "number" }).notNull(),
    billingCycle: text("billing_cycle").notNull().default("monthly"),
    status: text("status").notNull().default("paid"), // paid | pending | failed
    description: text("description").notNull().default(""),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("invoices_tenant_idx").on(table.tenantId)]
);

// ==========================================
// 3. IDENTITY, SESSIONS & RBAC
// ==========================================
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    avatarUrl: text("avatar_url"),
    bio: text("bio").notNull().default(""),
    education: text("education").notNull().default(""),
    // Strictly separate from tenant roles
    platformRole: text("platform_role").notNull().default("none"), // none | super_admin | platform_support | billing_admin
    isActive: boolean("is_active").notNull().default(true),
    emailVerified: boolean("email_verified").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("users_phone_idx").on(table.phone)]
);

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    activeTenantId: uuid("active_tenant_id").references(() => tenants.id, { onDelete: "set null" }),
    ipAddress: text("ip_address").notNull().default("127.0.0.1"),
    userAgent: text("user_agent").notNull().default("Browser"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("auth_sessions_user_idx").on(table.userId)]
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // org_owner | org_admin | academic_manager | instructor | teaching_assistant | student | guest
    role: text("role").notNull().default("student"),
    status: text("status").notNull().default("active"), // active | invited | suspended
    customPermissions: jsonb("custom_permissions").$type<string[]>().notNull().default([]),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("memberships_tenant_user_uniq").on(table.tenantId, table.userId),
    index("memberships_tenant_role_idx").on(table.tenantId, table.role),
  ]
);

// ==========================================
// 4. ACADEMIC CORE (TENANT-SCOPED)
// ==========================================
export const departments = pgTable(
  "departments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("departments_tenant_code_uniq").on(table.tenantId, table.code)]
);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id").references(() => departments.id, { onDelete: "set null" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    coverImage: text("cover_image").notNull().default("/images/course-ai.jpg"),
    leadInstructorId: uuid("lead_instructor_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").notNull().default("published"), // draft | published | archived
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    prerequisites: text("prerequisites").notNull().default(""),
    syllabusJson: jsonb("syllabus_json").$type<SyllabusModule[]>().notNull().default([]),
    progressPercent: integer("progress_percent").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("courses_tenant_code_uniq").on(table.tenantId, table.code),
    index("courses_tenant_idx").on(table.tenantId),
  ]
);

export const classes = pgTable(
  "classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    instructorId: uuid("instructor_id").references(() => users.id, { onDelete: "set null" }),
    capacity: integer("capacity").notNull().default(50),
    scheduleLabel: text("schedule_label").notNull().default("شنبه‌ها و دوشنبه‌ها ۱۸:۰۰ تا ۱۹:۳۰"),
    termName: text("term_name").notNull().default("ترم بهار ۱۴۰۵"),
    allowEarlyJoinMinutes: integer("allow_early_join_minutes").notNull().default(15),
    status: text("status").notNull().default("active"), // active | completed | archived
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("classes_tenant_code_uniq").on(table.tenantId, table.code),
    index("classes_tenant_idx").on(table.tenantId),
  ]
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("student"), // student | teaching_assistant | co_instructor
    status: text("status").notNull().default("active"), // active | dropped | completed
    enrolledAt: timestamp("enrolled_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("enrollments_class_user_uniq").on(table.classId, table.userId),
    index("enrollments_tenant_user_idx").on(table.tenantId, table.userId),
  ]
);

// ==========================================
// 5. LIVE CLASSROOM, BBB & RECORDINGS
// ==========================================
export const classSessions = pgTable(
  "class_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    instructorId: uuid("instructor_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    scheduledStartAt: timestamp("scheduled_start_at", { withTimezone: true }).notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(90),
    status: text("status").notNull().default("scheduled"), // scheduled | live | ended | cancelled
    maxParticipants: integer("max_participants").notNull().default(50),
    currentParticipants: integer("current_participants").notNull().default(0),
    simulatedParticipants: integer("simulated_participants").notNull().default(0),
    peakParticipants: integer("peak_participants").notNull().default(0),
    recordingEnabled: boolean("recording_enabled").notNull().default(true),
    waitingRoomEnabled: boolean("waiting_room_enabled").notNull().default(false),
    bbbMeetingId: text("bbb_meeting_id").notNull().unique(),
    bbbModeratorSecret: text("bbb_moderator_secret").notNull(),
    bbbAttendeeSecret: text("bbb_attendee_secret").notNull(),
    bbbNode: text("bbb_node").notNull().default("bbb-node-01.paramistech.ir"),
    accessMode: text("access_mode").$type<SessionAccessMode>().notNull().default("enrolled"),
    publicCode: text("public_code").unique(),
    guestFields: jsonb("guest_fields").$type<GuestField[]>().notNull().default([]),
    guestPasscode: text("guest_passcode"),
    actualStartAt: timestamp("actual_start_at", { withTimezone: true }),
    actualEndAt: timestamp("actual_end_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("class_sessions_tenant_idx").on(table.tenantId),
    index("class_sessions_status_idx").on(table.status),
  ]
);

export const sessionJoinTokens = pgTable(
  "session_join_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    roomRole: text("room_role").notNull().default("attendee"), // moderator | attendee
    bbbChecksum: text("bbb_checksum").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("join_tokens_session_idx").on(table.sessionId)]
);

/** People who joined a session through its public guest link (no account). */
export const sessionGuests = pgTable(
  "session_guests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    dataJson: jsonb("data_json").$type<Record<string, string>>().notNull().default({}),
    ipAddress: text("ip_address"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("session_guests_session_idx").on(table.sessionId)]
);

export const recordings = pgTable(
  "recordings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    bbbRecordId: text("bbb_record_id").notNull().unique(),
    title: text("title").notNull(),
    status: text("status").notNull().default("processing"), // pending | processing | ready | failed
    durationMinutes: integer("duration_minutes").notNull().default(0),
    sizeMb: integer("size_mb").notNull().default(0),
    playbackFormat: text("playback_format").notNull().default("presentation"), // presentation | video
    retryCount: integer("retry_count").notNull().default(0),
    published: boolean("published").notNull().default(true),
    summaryText: text("summary_text").notNull().default(""),
    playbackUrl: text("playback_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("recordings_tenant_idx").on(table.tenantId)]
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("present"), // present | late | absent | excused
    firstJoinAt: timestamp("first_join_at", { withTimezone: true }),
    lastJoinAt: timestamp("last_join_at", { withTimezone: true }),
    lastLeaveAt: timestamp("last_leave_at", { withTimezone: true }),
    totalMinutes: integer("total_minutes").notNull().default(0),
    attendancePercent: integer("attendance_percent").notNull().default(0),
    joinCount: integer("join_count").notNull().default(0),
    isCurrentlyInRoom: boolean("is_currently_in_room").notNull().default(false),
    lateMinutes: integer("late_minutes").notNull().default(0),
    earlyLeaveMinutes: integer("early_leave_minutes").notNull().default(0),
    absenceReason: text("absence_reason").notNull().default(""),
    // Participation, filled from BigBlueButton's learning-analytics callback
    chatCount: integer("chat_count").notNull().default(0),
    talkSeconds: integer("talk_seconds").notNull().default(0),
    raiseHandCount: integer("raise_hand_count").notNull().default(0),
    pollVotes: integer("poll_votes").notNull().default(0),
    participationScore: integer("participation_score").notNull().default(0),
    source: text("source").notNull().default("platform"), // platform | bbb
    adjustedBy: uuid("adjusted_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("attendance_session_user_uniq").on(table.sessionId, table.userId),
    index("attendance_tenant_idx").on(table.tenantId),
  ]
);

// ==========================================
// 6. LEARNING CONTENT, ASSESSMENTS & GRADES
// ==========================================
export const materials = pgTable(
  "materials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("pdf"), // pdf | slides | video | audio | image | link | article
    moduleOrder: integer("module_order").notNull().default(1),
    fileSizeMb: real("file_size_mb").notNull().default(0),
    storageKey: text("storage_key").notNull().default(""),
    externalUrl: text("external_url"),
    contentBody: text("content_body").notNull().default(""),
    allowDownload: boolean("allow_download").notNull().default(true),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("materials_tenant_idx").on(table.tenantId)]
);

export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    maxScore: real("max_score").notNull().default(20),
    weightPercent: integer("weight_percent").notNull().default(25),
    allowResubmission: boolean("allow_resubmission").notNull().default(true),
    status: text("status").notNull().default("published"), // draft | published | closed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("assignments_tenant_idx").on(table.tenantId)]
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    answerText: text("answer_text").notNull().default(""),
    attachmentName: text("attachment_name"),
    attachmentUrl: text("attachment_url"),
    score: real("score"),
    feedback: text("feedback").notNull().default(""),
    status: text("status").notNull().default("submitted"), // submitted | graded | resubmitted
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    gradedBy: uuid("graded_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    uniqueIndex("submissions_assignment_student_uniq").on(table.assignmentId, table.studentId),
    index("submissions_tenant_idx").on(table.tenantId),
  ]
);

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    durationMinutes: integer("duration_minutes").notNull().default(45),
    maxAttempts: integer("max_attempts").notNull().default(2),
    maxScore: real("max_score").notNull().default(20),
    weightPercent: integer("weight_percent").notNull().default(45),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(false),
    questionsJson: jsonb("questions_json").$type<ExamQuestion[]>().notNull().default([]),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("published"), // draft | published | closed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("exams_tenant_idx").on(table.tenantId)]
);

export const examAttempts = pgTable(
  "exam_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    answersJson: jsonb("answers_json").$type<Record<string, string>>().notNull().default({}),
    score: real("score"),
    status: text("status").notNull().default("graded"), // in_progress | submitted | graded
    feedback: text("feedback").notNull().default(""),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("exam_attempts_tenant_idx").on(table.tenantId)]
);

// ==========================================
// 7. NOTIFICATIONS, AUDIT & PLATFORM SYSTEM
// ==========================================
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").notNull().default("system"), // session | assignment | grade | recording | announcement | system
    channel: text("channel").notNull().default("in_app"), // in_app | email | sms | telegram | pwa
    linkUrl: text("link_url"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("notifications_user_idx").on(table.userId)]
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    targetRole: text("target_role").notNull().default("all"), // all | student | instructor
    pinned: boolean("pinned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("announcements_tenant_idx").on(table.tenantId)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull().default("System"),
    scope: text("scope").notNull().default("tenant"), // platform | tenant
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    detailsJson: jsonb("details_json").$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text("ip_address").notNull().default("127.0.0.1"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("audit_logs_tenant_idx").on(table.tenantId),
    index("audit_logs_created_idx").on(table.createdAt),
  ]
);

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  valueJson: jsonb("value_json").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Private, tenant-scoped file metadata. Binary content lives on disk under
 * FILE_STORAGE_DIR (never under /public) and is only served through the
 * authorized /api/v1/files/[id] route.
 */
export const files = pgTable(
  "files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    purpose: text("purpose").notNull(), // material | submission
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storagePath: text("storage_path").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("files_tenant_idx").on(table.tenantId)]
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("password_resets_user_idx").on(table.userId)]
);

export const readinessChecklist = pgTable("readiness_checklist", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  phase: text("phase").notNull(),
  category: text("category").notNull(), // tenants | academic | live_class | security_billing
  title: text("title").notNull(),
  isCompleted: boolean("is_completed").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
