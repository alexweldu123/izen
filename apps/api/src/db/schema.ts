import { randomUUID } from 'node:crypto';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';

// This Postgres database is shared with another (Prisma-managed) application
// living in the `public` schema. To avoid any collision, every table in this
// project lives under its own dedicated schema. Drizzle qualifies all table
// names with it (e.g. `"izone_site"."users"`).
export const izoneSchema = pgSchema('izone_site');

// ─── Enums (as `as const` tuples for type safety on the TS side) ──────────

export const USER_ROLES = ['SUPER_ADMIN', 'EDITOR', 'MEMBER', 'THERAPIST'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CONTENT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const INSTRUMENTS = ['GAD7', 'PHQ9'] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

export const SEVERITY_BANDS = [
  'MINIMAL',
  'MILD',
  'MODERATE',
  'MODERATELY_SEVERE',
  'SEVERE',
] as const;
export type SeverityBand = (typeof SEVERITY_BANDS)[number];

export const RISK_SEVERITIES = ['LOW', 'MODERATE', 'HIGH'] as const;
export type RiskSeverity = (typeof RISK_SEVERITIES)[number];

export const SLOT_STATUSES = ['OPEN', 'BOOKED', 'BLOCKED'] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export const SESSION_STATUSES = ['BOOKED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const REMINDER_STATUSES = ['SCHEDULED', 'SENT', 'CANCELLED'] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];

export const JOURNAL_KINDS = ['GUIDED', 'FREEFORM'] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const EXERCISE_CATEGORIES = ['CBT', 'BREATHING', 'GROUNDING', 'MINDFULNESS'] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export const ASSIGNMENT_KINDS = ['EXERCISE', 'JOURNAL_PROMPT'] as const;
export type AssignmentKind = (typeof ASSIGNMENT_KINDS)[number];

export const ASSIGNMENT_STATUSES = ['ASSIGNED', 'COMPLETED'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const CARE_GOAL_STATUSES = ['ACTIVE', 'ACHIEVED', 'PAUSED', 'DISCONTINUED'] as const;
export type CareGoalStatus = (typeof CARE_GOAL_STATUSES)[number];

// Named enum types, created inside the dedicated schema.
export const userRoleEnum = izoneSchema.enum('user_role', USER_ROLES);
export const contentStatusEnum = izoneSchema.enum('content_status', CONTENT_STATUSES);
export const instrumentEnum = izoneSchema.enum('instrument', INSTRUMENTS);
export const severityBandEnum = izoneSchema.enum('severity_band', SEVERITY_BANDS);
export const riskSeverityEnum = izoneSchema.enum('risk_severity', RISK_SEVERITIES);
export const slotStatusEnum = izoneSchema.enum('slot_status', SLOT_STATUSES);
export const sessionStatusEnum = izoneSchema.enum('session_status', SESSION_STATUSES);
export const reminderStatusEnum = izoneSchema.enum('reminder_status', REMINDER_STATUSES);
export const journalKindEnum = izoneSchema.enum('journal_kind', JOURNAL_KINDS);
export const exerciseCategoryEnum = izoneSchema.enum('exercise_category', EXERCISE_CATEGORIES);
export const assignmentKindEnum = izoneSchema.enum('assignment_kind', ASSIGNMENT_KINDS);
export const assignmentStatusEnum = izoneSchema.enum('assignment_status', ASSIGNMENT_STATUSES);
export const careGoalStatusEnum = izoneSchema.enum('care_goal_status', CARE_GOAL_STATUSES);

const id = () =>
  varchar('id', { length: 36 })
    .primaryKey()
    .$defaultFn(() => randomUUID());

// `{ mode: 'date' }` makes drizzle hydrate Postgres timestamps as JS `Date`
// objects (the same shape the rest of the code expects, e.g. `.getTime()`).
const createdAt = () => timestamp('created_at', { mode: 'date' }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { mode: 'date' })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ─── Users ────────────────────────────────────────────────────────────────

export const users = izoneSchema.table(
  'users',
  {
    id: id(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    role: userRoleEnum('role').notNull().default('EDITOR'),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    emailIdx: index('users_email_idx').on(t.email),
  }),
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// ─── Refresh tokens (rotation) ────────────────────────────────────────────

export const refreshTokens = izoneSchema.table(
  'refresh_tokens',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: varchar('family_id', { length: 36 }).notNull(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    replacedByHash: varchar('replaced_by_hash', { length: 128 }),
    expiresAt: timestamp('expires_at', { mode: 'date' }).notNull(),
    revokedAt: timestamp('revoked_at', { mode: 'date' }),
    userAgent: varchar('user_agent', { length: 500 }),
    ipAddress: varchar('ip_address', { length: 45 }),
    createdAt: createdAt(),
  },
  (t) => ({
    userIdx: index('refresh_tokens_user_idx').on(t.userId),
    familyIdx: index('refresh_tokens_family_idx').on(t.familyId),
    expiresIdx: index('refresh_tokens_expires_idx').on(t.expiresAt),
  }),
);

export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;

// ─── Media assets ─────────────────────────────────────────────────────────

export const mediaAssets = izoneSchema.table(
  'media_assets',
  {
    id: id(),
    filename: varchar('filename', { length: 255 }).notNull(),
    originalFilename: varchar('original_filename', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 120 }).notNull(),
    bytes: integer('bytes').notNull(),
    width: integer('width'),
    height: integer('height'),
    alt: varchar('alt', { length: 500 }),
    storageDriver: varchar('storage_driver', { length: 20 }).notNull().default('local'),
    storagePath: varchar('storage_path', { length: 500 }).notNull(),
    publicUrl: varchar('public_url', { length: 1000 }),
    uploadedById: varchar('uploaded_by_id', { length: 36 }).references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    mimeIdx: index('media_assets_mime_idx').on(t.mimeType),
    uploaderIdx: index('media_assets_uploader_idx').on(t.uploadedById),
  }),
);

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type NewMediaAsset = typeof mediaAssets.$inferInsert;

// ─── Items (generic example content table) ────────────────────────────────
// A single, generic publishable content type. Clone & rename this table (and
// its route) for each real content type your project needs.

export const items = izoneSchema.table(
  'items',
  {
    id: id(),
    slug: varchar('slug', { length: 200 }).notNull().unique(),
    status: contentStatusEnum('status').notNull().default('DRAFT'),
    sortOrder: integer('sort_order').notNull().default(0),
    title: varchar('title', { length: 255 }).notNull(),
    summary: varchar('summary', { length: 500 }),
    body: text('body'),
    coverImageId: varchar('cover_image_id', { length: 36 }).references(() => mediaAssets.id, {
      onDelete: 'set null',
    }),
    seoTitle: varchar('seo_title', { length: 255 }),
    seoDescription: varchar('seo_description', { length: 500 }),
    publishedAt: timestamp('published_at', { mode: 'date' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    slugIdx: index('items_slug_idx').on(t.slug),
    statusIdx: index('items_status_idx').on(t.status),
  }),
);

export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 1 — Intake, Screening & Safety (clinical)
// ═══════════════════════════════════════════════════════════════════════════

// ─── Consent records (informed consent, captured at registration) ──────────
// One row per accepted consent document. Append-only history; never updated.

export const consentRecords = izoneSchema.table(
  'consent_records',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentType: varchar('document_type', { length: 60 }).notNull().default('INFORMED_CONSENT'),
    version: varchar('version', { length: 40 }).notNull(),
    acceptedAt: timestamp('accepted_at', { mode: 'date' }).notNull().defaultNow(),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: varchar('user_agent', { length: 500 }),
  },
  (t) => ({
    userIdx: index('consent_records_user_idx').on(t.userId),
  }),
);

export type ConsentRecord = typeof consentRecords.$inferSelect;
export type NewConsentRecord = typeof consentRecords.$inferInsert;

// ─── Assessments (immutable screening results) ─────────────────────────────
// A scored GAD-7 / PHQ-9 submission. Records are write-once: the raw answers,
// the server-computed score, and the severity band are all frozen at creation.
// Never UPDATE or DELETE — re-screening creates a new row.

export const assessments = izoneSchema.table(
  'assessments',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    instrument: instrumentEnum('instrument').notNull(),
    // Raw 0–3 Likert answers, in item order. Frozen at submission.
    answers: jsonb('answers').$type<number[]>().notNull(),
    totalScore: integer('total_score').notNull(),
    severityBand: severityBandEnum('severity_band').notNull(),
    createdAt: createdAt(),
  },
  (t) => ({
    userIdx: index('assessments_user_idx').on(t.userId),
    instrumentIdx: index('assessments_instrument_idx').on(t.instrument),
  }),
);

export type Assessment = typeof assessments.$inferSelect;
export type NewAssessment = typeof assessments.$inferInsert;

// ─── Risk events (append-only safety audit trail) ──────────────────────────
// Emitted by the safety module when triage detects elevated risk (e.g. a
// positive PHQ-9 Q9). Append-only — these are a clinical audit record.

export const riskEvents = izoneSchema.table(
  'risk_events',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    assessmentId: varchar('assessment_id', { length: 36 }).references(() => assessments.id, {
      onDelete: 'set null',
    }),
    // e.g. 'PHQ9_Q9_POSITIVE', 'SEVERE_BAND'. Kept as a string for forward flexibility.
    type: varchar('type', { length: 60 }).notNull(),
    severity: riskSeverityEnum('severity').notNull(),
    detail: jsonb('detail').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => ({
    userIdx: index('risk_events_user_idx').on(t.userId),
    typeIdx: index('risk_events_type_idx').on(t.type),
  }),
);

export type RiskEvent = typeof riskEvents.$inferSelect;
export type NewRiskEvent = typeof riskEvents.$inferInsert;

// ─── Care preferences (goals + matching preferences) ───────────────────────
// One mutable row per member, captured at the end of onboarding and editable
// later. Feeds Phase 2 care matching.

export const carePreferences = izoneSchema.table('care_preferences', {
  id: id(),
  userId: varchar('user_id', { length: 36 })
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  goals: jsonb('goals').$type<string[]>().notNull().default([]),
  preferredModalities: jsonb('preferred_modalities').$type<string[]>().notNull().default([]),
  preferredTherapistGender: varchar('preferred_therapist_gender', { length: 20 })
    .notNull()
    .default('NO_PREFERENCE'),
  // Member location, used to match therapists in their area.
  city: varchar('city', { length: 120 }),
  region: varchar('region', { length: 120 }),
  country: varchar('country', { length: 80 }),
  // NO_PREFERENCE | ONLINE | IN_PERSON
  preferredSessionFormat: varchar('preferred_session_format', { length: 20 })
    .notNull()
    .default('NO_PREFERENCE'),
  notes: text('notes'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type CarePreferences = typeof carePreferences.$inferSelect;
export type NewCarePreferences = typeof carePreferences.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 2 — Care Matching & Therapist Profiles
// ═══════════════════════════════════════════════════════════════════════════

// ─── Therapists (public-facing profile + matching attributes) ──────────────

export const therapists = izoneSchema.table(
  'therapists',
  {
    id: id(),
    // Stable, human-readable key — used for profile URLs and idempotent seeding.
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    // Optional login account (role THERAPIST) so the therapist can reply to
    // messages. Null for profiles without an account yet.
    userId: varchar('user_id', { length: 36 })
      .unique()
      .references(() => users.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 160 }).notNull(),
    credentials: varchar('credentials', { length: 120 }).notNull().default(''),
    title: varchar('title', { length: 160 }).notNull().default(''),
    bio: text('bio').notNull().default(''),
    photoUrl: varchar('photo_url', { length: 1000 }),
    introVideoUrl: varchar('intro_video_url', { length: 1000 }),
    // FEMALE | MALE | NONBINARY (kept as varchar to avoid enum churn).
    gender: varchar('gender', { length: 20 }).notNull(),
    specialties: jsonb('specialties').$type<string[]>().notNull().default([]),
    modalities: jsonb('modalities').$type<string[]>().notNull().default([]),
    languages: jsonb('languages').$type<string[]>().notNull().default([]),
    yearsExperience: integer('years_experience').notNull().default(0),
    // Location, for area-based matching and in-person sessions.
    city: varchar('city', { length: 120 }),
    region: varchar('region', { length: 120 }),
    country: varchar('country', { length: 80 }),
    // Session formats offered: subset of ['ONLINE', 'IN_PERSON'].
    sessionFormats: jsonb('session_formats').$type<string[]>().notNull().default(['ONLINE']),
    // Whether this therapist is equipped for higher-acuity (severe-band) cases.
    handlesHighAcuity: boolean('handles_high_acuity').notNull().default(false),
    acceptingNewClients: boolean('accepting_new_clients').notNull().default(true),
    // Lightweight availability proxy for ranking; real scheduling is Phase 3.
    openSlots: integer('open_slots').notNull().default(0),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    slugIdx: index('therapists_slug_idx').on(t.slug),
    acceptingIdx: index('therapists_accepting_idx').on(t.acceptingNewClients),
  }),
);

export type Therapist = typeof therapists.$inferSelect;
export type NewTherapist = typeof therapists.$inferInsert;

// ─── Therapist selection (the member's current chosen therapist) ───────────
// One mutable row per member; re-selecting updates it. Selection history /
// booking is a later phase.

export const therapistSelections = izoneSchema.table(
  'therapist_selections',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    therapistId: varchar('therapist_id', { length: 36 })
      .notNull()
      .references(() => therapists.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    therapistIdx: index('therapist_selections_therapist_idx').on(t.therapistId),
  }),
);

export type TherapistSelection = typeof therapistSelections.$inferSelect;
export type NewTherapistSelection = typeof therapistSelections.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 3 — Booking & Scheduling
// ═══════════════════════════════════════════════════════════════════════════

// ─── Session slots (a therapist's bookable times, stored in UTC) ───────────
// Times are stored as UTC instants; clients render them in the member's local
// time zone. A slot is OPEN until booked. One slot ⇒ at most one session.

export const sessionSlots = izoneSchema.table(
  'session_slots',
  {
    id: id(),
    therapistId: varchar('therapist_id', { length: 36 })
      .notNull()
      .references(() => therapists.id, { onDelete: 'cascade' }),
    startsAt: timestamp('starts_at', { mode: 'date', withTimezone: true }).notNull(),
    durationMin: integer('duration_min').notNull().default(50),
    status: slotStatusEnum('status').notNull().default('OPEN'),
    createdAt: createdAt(),
  },
  (t) => ({
    // A therapist can't have two slots starting at the same instant.
    therapistStartUnique: unique('session_slots_therapist_start_unique').on(
      t.therapistId,
      t.startsAt,
    ),
    therapistStatusIdx: index('session_slots_therapist_status_idx').on(t.therapistId, t.status),
  }),
);

export type SessionSlot = typeof sessionSlots.$inferSelect;
export type NewSessionSlot = typeof sessionSlots.$inferInsert;

// ─── Sessions (a member's booking) ─────────────────────────────────────────

export const sessions = izoneSchema.table(
  'sessions',
  {
    id: id(),
    memberId: varchar('member_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    therapistId: varchar('therapist_id', { length: 36 })
      .notNull()
      .references(() => therapists.id, { onDelete: 'cascade' }),
    slotId: varchar('slot_id', { length: 36 })
      .notNull()
      .references(() => sessionSlots.id, { onDelete: 'restrict' }),
    startsAt: timestamp('starts_at', { mode: 'date', withTimezone: true }).notNull(),
    durationMin: integer('duration_min').notNull().default(50),
    status: sessionStatusEnum('status').notNull().default('BOOKED'),
    // IANA time zone captured at booking (e.g. "America/New_York").
    timezone: varchar('timezone', { length: 64 }).notNull(),
    // ONLINE | IN_PERSON
    format: varchar('format', { length: 20 }).notNull().default('ONLINE'),
    prepNote: text('prep_note'),
    cancelReason: varchar('cancel_reason', { length: 500 }),
    // True if the latest change (cancel/reschedule) was inside the 24h window.
    lateChange: boolean('late_change').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    memberIdx: index('sessions_member_idx').on(t.memberId),
    therapistIdx: index('sessions_therapist_idx').on(t.therapistId),
    startsIdx: index('sessions_starts_idx').on(t.startsAt),
  }),
);

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;

// ─── Session reminders (scheduled notifications) ───────────────────────────
// We persist *when* each reminder should fire. Actual delivery (email/SMS/push)
// is a documented extension point — a worker would poll for due, SCHEDULED rows.

export const sessionReminders = izoneSchema.table(
  'session_reminders',
  {
    id: id(),
    sessionId: varchar('session_id', { length: 36 })
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    channel: varchar('channel', { length: 20 }).notNull(), // EMAIL | SMS | PUSH
    sendAt: timestamp('send_at', { mode: 'date', withTimezone: true }).notNull(),
    status: reminderStatusEnum('status').notNull().default('SCHEDULED'),
    createdAt: createdAt(),
  },
  (t) => ({
    sessionIdx: index('session_reminders_session_idx').on(t.sessionId),
    dueIdx: index('session_reminders_due_idx').on(t.status, t.sendAt),
  }),
);

export type SessionReminder = typeof sessionReminders.$inferSelect;
export type NewSessionReminder = typeof sessionReminders.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 4a — Async Messaging
// ═══════════════════════════════════════════════════════════════════════════

// ─── Conversations (one thread per member↔therapist pair) ──────────────────

export const conversations = izoneSchema.table(
  'conversations',
  {
    id: id(),
    memberId: varchar('member_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    therapistId: varchar('therapist_id', { length: 36 })
      .notNull()
      .references(() => therapists.id, { onDelete: 'cascade' }),
    lastMessageAt: timestamp('last_message_at', { mode: 'date', withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    pairUnique: unique('conversations_member_therapist_unique').on(t.memberId, t.therapistId),
    memberIdx: index('conversations_member_idx').on(t.memberId),
    therapistIdx: index('conversations_therapist_idx').on(t.therapistId),
  }),
);

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;

// ─── Messages (bodies encrypted at rest) ───────────────────────────────────
// `body` holds AES-256-GCM ciphertext (iv:tag:ciphertext, base64). Plaintext is
// never persisted. `senderRole` records which side wrote it.

export const messages = izoneSchema.table(
  'messages',
  {
    id: id(),
    conversationId: varchar('conversation_id', { length: 36 })
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderRole: varchar('sender_role', { length: 20 }).notNull(), // MEMBER | THERAPIST
    senderUserId: varchar('sender_user_id', { length: 36 }).references(() => users.id, {
      onDelete: 'set null',
    }),
    body: text('body').notNull(),
    readAt: timestamp('read_at', { mode: 'date', withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => ({
    conversationIdx: index('messages_conversation_idx').on(t.conversationId, t.createdAt),
  }),
);

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 5 — Self-Guided Tools
// ═══════════════════════════════════════════════════════════════════════════

// ─── Mood check-ins (private to the member; deliberately streak-free) ──────

export const moodCheckIns = izoneSchema.table(
  'mood_check_ins',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mood: integer('mood').notNull(), // 1–5
    note: varchar('note', { length: 500 }),
    factors: jsonb('factors').$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => ({
    userIdx: index('mood_check_ins_user_idx').on(t.userId, t.createdAt),
  }),
);

export type MoodCheckIn = typeof moodCheckIns.$inferSelect;
export type NewMoodCheckIn = typeof moodCheckIns.$inferInsert;

// ─── Journal entries (body encrypted at rest; private unless shared) ───────

export const journalEntries = izoneSchema.table(
  'journal_entries',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: journalKindEnum('kind').notNull(),
    prompt: varchar('prompt', { length: 500 }),
    body: text('body').notNull(), // AES-256-GCM ciphertext
    // Private by default. Members opt in to share with their therapist.
    sharedWithTherapist: boolean('shared_with_therapist').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    userIdx: index('journal_entries_user_idx').on(t.userId, t.createdAt),
  }),
);

export type JournalEntry = typeof journalEntries.$inferSelect;
export type NewJournalEntry = typeof journalEntries.$inferInsert;

// ─── Exercise library (public catalog content) ────────────────────────────

export const exercises = izoneSchema.table(
  'exercises',
  {
    id: id(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    title: varchar('title', { length: 160 }).notNull(),
    category: exerciseCategoryEnum('category').notNull(),
    durationMin: integer('duration_min').notNull(),
    summary: varchar('summary', { length: 500 }).notNull().default(''),
    steps: jsonb('steps').$type<string[]>().notNull().default([]),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    categoryIdx: index('exercises_category_idx').on(t.category),
  }),
);

export type Exercise = typeof exercises.$inferSelect;
export type NewExercise = typeof exercises.$inferInsert;

// ─── Exercise completions (note encrypted if present) ──────────────────────

export const exerciseCompletions = izoneSchema.table(
  'exercise_completions',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: varchar('exercise_id', { length: 36 })
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    note: text('note'), // ciphertext or null
    completedAt: createdAt(),
  },
  (t) => ({
    userIdx: index('exercise_completions_user_idx').on(t.userId, t.completedAt),
  }),
);

export type ExerciseCompletion = typeof exerciseCompletions.$inferSelect;
export type NewExerciseCompletion = typeof exerciseCompletions.$inferInsert;

// ─── Assignments (therapist → member work that flows back) ─────────────────

export const assignments = izoneSchema.table(
  'assignments',
  {
    id: id(),
    therapistId: varchar('therapist_id', { length: 36 })
      .notNull()
      .references(() => therapists.id, { onDelete: 'cascade' }),
    memberId: varchar('member_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: assignmentKindEnum('kind').notNull(),
    exerciseId: varchar('exercise_id', { length: 36 }).references(() => exercises.id, {
      onDelete: 'set null',
    }),
    prompt: varchar('prompt', { length: 500 }),
    note: varchar('note', { length: 1000 }),
    status: assignmentStatusEnum('status').notNull().default('ASSIGNED'),
    assignedAt: createdAt(),
    completedAt: timestamp('completed_at', { mode: 'date', withTimezone: true }),
  },
  (t) => ({
    memberIdx: index('assignments_member_idx').on(t.memberId),
    therapistIdx: index('assignments_therapist_idx').on(t.therapistId),
  }),
);

export type Assignment = typeof assignments.$inferSelect;
export type NewAssignment = typeof assignments.$inferInsert;

// ─── Care goals (therapist-set treatment goals; member + therapist read) ────

export const careGoals = izoneSchema.table(
  'care_goals',
  {
    id: id(),
    therapistId: varchar('therapist_id', { length: 36 })
      .notNull()
      .references(() => therapists.id, { onDelete: 'cascade' }),
    memberId: varchar('member_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    status: careGoalStatusEnum('status').notNull().default('ACTIVE'),
    progressNote: varchar('progress_note', { length: 1000 }),
    targetDate: timestamp('target_date', { mode: 'date', withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    memberIdx: index('care_goals_member_idx').on(t.memberId),
    therapistIdx: index('care_goals_therapist_idx').on(t.therapistId),
  }),
);

export type CareGoal = typeof careGoals.$inferSelect;
export type NewCareGoal = typeof careGoals.$inferInsert;
