import { z } from 'zod';

// =============================================================================
// Auth
// =============================================================================
export const userRoleSchema = z.enum(['SUPER_ADMIN', 'EDITOR', 'MEMBER', 'THERAPIST']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const loginSchema = z.object({
  email: z.string().email('Invalid email').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

// =============================================================================
// Pagination
// =============================================================================
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationInput = z.infer<typeof paginationSchema>;

// =============================================================================
// Contact form
// =============================================================================
const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

export const contactFormSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().regex(phoneRegex).optional(),
  message: z.string().min(10).max(5000),
});
export type ContactFormInput = z.infer<typeof contactFormSchema>;

// =============================================================================
// Items (example resource)
// =============================================================================
export const itemStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export type ItemStatus = z.infer<typeof itemStatusSchema>;

export const itemInputSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be a lowercase kebab-case slug'),
  title: z.string().min(1).max(200),
  summary: z.string().max(500).optional(),
  body: z.string().optional(),
  status: itemStatusSchema.default('DRAFT'),
});
export type ItemInput = z.infer<typeof itemInputSchema>;

// =============================================================================
// API response envelopes
// =============================================================================
export interface ApiSuccess<T> {
  ok: true;
  data: T;
}
export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// =============================================================================
// Phase 1 — Auth (registration + informed consent)
// =============================================================================

/**
 * Informed-consent capture at registration. `accepted` must be the literal
 * `true` (an unchecked box is a validation error, never a silent default).
 * `version` pins which consent document the member agreed to.
 */
export const consentInputSchema = z.object({
  documentType: z.literal('INFORMED_CONSENT').default('INFORMED_CONSENT'),
  version: z.string().min(1).max(40),
  accepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the informed-consent agreement to continue' }),
  }),
});
export type ConsentInput = z.infer<typeof consentInputSchema>;

// Declared here (not with the Phase 2 therapist schemas below) because
// registration needs it: a therapist account captures gender at signup for
// care matching.
export const therapistGenderSchema = z.enum(['FEMALE', 'MALE', 'NONBINARY']);
export type TherapistGender = z.infer<typeof therapistGenderSchema>;

/**
 * Which kind of account is being created. Members get care right away;
 * therapists also get a linked (unlisted) therapist profile that an admin
 * reviews before it appears in matching.
 */
export const accountTypeSchema = z.enum(['MEMBER', 'THERAPIST']);
export type AccountType = z.infer<typeof accountTypeSchema>;

export const registerSchema = z
  .object({
    email: z.string().email('Invalid email').max(255),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[a-z]/, 'Must include a lowercase letter')
      .regex(/[A-Z]/, 'Must include an uppercase letter')
      .regex(/[0-9]/, 'Must include a number'),
    name: z.string().min(1, 'Name is required').max(255),
    consent: consentInputSchema,
    accountType: accountTypeSchema.default('MEMBER'),
    // Required when accountType is THERAPIST; drives gender-preference matching.
    gender: therapistGenderSchema.optional(),
  })
  .refine((d) => d.accountType !== 'THERAPIST' || d.gender !== undefined, {
    message: 'Please select a gender for your therapist profile',
    path: ['gender'],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

// =============================================================================
// Phase 1 — Intake & Screening (GAD-7 / PHQ-9)
// =============================================================================

export const instrumentKeySchema = z.enum(['GAD7', 'PHQ9']);
export type InstrumentKey = z.infer<typeof instrumentKeySchema>;

/** Severity bands across both instruments. GAD-7 never reaches MODERATELY_SEVERE. */
export const severityBandSchema = z.enum([
  'MINIMAL',
  'MILD',
  'MODERATE',
  'MODERATELY_SEVERE',
  'SEVERE',
]);
export type SeverityBand = z.infer<typeof severityBandSchema>;

/**
 * A set of answers for one instrument. Each answer is a 0–3 Likert value.
 * The exact required length is validated server-side against the instrument
 * definition (GAD-7 = 7 items, PHQ-9 = 9 items) — the canonical source of truth.
 */
export const submitAssessmentSchema = z.object({
  instrument: instrumentKeySchema,
  answers: z.array(z.number().int().min(0).max(3)).min(1).max(20),
});
export type SubmitAssessmentInput = z.infer<typeof submitAssessmentSchema>;

// ─── DTOs returned by the screening API ─────────────────────────────────────

export interface InstrumentItemDTO {
  /** Zero-based position in the answers array. */
  index: number;
  text: string;
}

export interface InstrumentOptionDTO {
  value: number;
  label: string;
}

export interface InstrumentDTO {
  key: InstrumentKey;
  title: string;
  description: string;
  instructions: string;
  options: InstrumentOptionDTO[];
  items: InstrumentItemDTO[];
  maxScore: number;
}

/**
 * The triage signal returned alongside a scored assessment.
 *   NONE       — no elevated concern; proceed normally.
 *   SUPPORTIVE — elevated symptoms; surface support, not a crisis.
 *   URGENT     — crisis indicators (e.g. PHQ-9 Q9 > 0); show crisis resources.
 *
 * NOTE: thresholds and copy are engineering defaults and MUST be reviewed and
 * signed off by licensed clinicians before any real-world use.
 */
export const safetyLevelSchema = z.enum(['NONE', 'SUPPORTIVE', 'URGENT']);
export type SafetyLevel = z.infer<typeof safetyLevelSchema>;

export interface SafetyAction {
  level: SafetyLevel;
  message: string;
  showCrisisResources: boolean;
}

export interface AssessmentResultDTO {
  id: string;
  instrument: InstrumentKey;
  totalScore: number;
  maxScore: number;
  severityBand: SeverityBand;
  /** Plain-language description of the band. */
  interpretation: string;
  /** Recommended next path for the member. */
  recommendedPath: string;
  safetyAction: SafetyAction;
  createdAt: string;
}

export interface CrisisResourceDTO {
  name: string;
  description: string;
  phone?: string;
  sms?: string;
  url?: string;
  availability: string;
}

// =============================================================================
// Phase 1 — Goals & care preferences
// =============================================================================

export const therapistGenderPreferenceSchema = z.enum([
  'NO_PREFERENCE',
  'FEMALE',
  'MALE',
  'NONBINARY',
]);
export type TherapistGenderPreference = z.infer<typeof therapistGenderPreferenceSchema>;

// How a session is delivered. Online works anywhere; in-person needs the
// therapist's area. Region still matters for online (clinicians are licensed
// per state/region).
export const SESSION_FORMATS = ['ONLINE', 'IN_PERSON'] as const;
export type SessionFormat = (typeof SESSION_FORMATS)[number];
export const sessionFormatSchema = z.enum(['ONLINE', 'IN_PERSON']);

export const sessionFormatPreferenceSchema = z.enum(['NO_PREFERENCE', 'ONLINE', 'IN_PERSON']);
export type SessionFormatPreference = z.infer<typeof sessionFormatPreferenceSchema>;

export const carePreferencesSchema = z.object({
  goals: z.array(z.string().min(1).max(200)).max(20).default([]),
  preferredModalities: z.array(z.string().min(1).max(80)).max(20).default([]),
  preferredTherapistGender: therapistGenderPreferenceSchema.default('NO_PREFERENCE'),
  // Location, used to match therapists in the member's area.
  city: z.string().max(120).optional(),
  region: z.string().max(120).optional(),
  country: z.string().max(80).optional(),
  preferredSessionFormat: sessionFormatPreferenceSchema.default('NO_PREFERENCE'),
  notes: z.string().max(2000).optional(),
});
export type CarePreferencesInput = z.infer<typeof carePreferencesSchema>;

export interface CarePreferencesDTO {
  goals: string[];
  preferredModalities: string[];
  preferredTherapistGender: TherapistGenderPreference;
  city: string | null;
  region: string | null;
  country: string | null;
  preferredSessionFormat: SessionFormatPreference;
  notes: string | null;
  updatedAt: string;
}

// =============================================================================
// Phase 2 — Care Matching & Therapist Profiles
// =============================================================================

// Shared vocabularies (kept here so web filters and the API speak the same
// language as the matching engine). Therapist specialties are the "focus areas"
// the ranker maps assessment bands and member goals onto.
export const THERAPIST_SPECIALTIES = [
  'Anxiety',
  'Depression',
  'Stress',
  'Sleep',
  'Grief',
  'Relationships',
  'Trauma',
] as const;
export type TherapistSpecialty = (typeof THERAPIST_SPECIALTIES)[number];

// Mirrors the modality options offered during onboarding.
export const THERAPIST_MODALITIES = [
  'CBT',
  'Mindfulness',
  'Talk therapy',
  'EMDR',
  'Couples',
  'Family',
] as const;
export type TherapistModality = (typeof THERAPIST_MODALITIES)[number];

// (therapistGenderSchema lives in the Auth section above — registration uses it.)

// ─── Browse / filter ─────────────────────────────────────────────────────

export const therapistBrowseQuerySchema = z.object({
  specialty: z.string().max(40).optional(),
  modality: z.string().max(40).optional(),
  gender: therapistGenderSchema.optional(),
  q: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type TherapistBrowseQuery = z.infer<typeof therapistBrowseQuerySchema>;

// ─── Selection ───────────────────────────────────────────────────────────

export const selectTherapistSchema = z.object({
  therapistId: z.string().uuid(),
});
export type SelectTherapistInput = z.infer<typeof selectTherapistSchema>;

// ─── DTOs ──────────────────────────────────────────────────────────────────

export interface TherapistDTO {
  id: string;
  slug: string;
  name: string;
  /** Post-nominals / license, e.g. "LCSW" or "PhD". */
  credentials: string;
  /** Role line, e.g. "Licensed Clinical Psychologist". */
  title: string;
  bio: string;
  photoUrl: string | null;
  introVideoUrl: string | null;
  gender: TherapistGender;
  specialties: string[];
  modalities: string[];
  languages: string[];
  yearsExperience: number;
  acceptingNewClients: boolean;
  /** Location used for area-based matching and in-person sessions. */
  city: string | null;
  region: string | null;
  country: string | null;
  /** Session formats offered, e.g. ['ONLINE', 'IN_PERSON']. */
  sessionFormats: SessionFormat[];
}

/** A therapist plus why they were matched, with a deterministic score. */
export interface RankedMatchDTO {
  therapist: TherapistDTO;
  score: number;
  /** Human-readable reasons this therapist fits, in priority order. */
  reasons: string[];
}

export interface SelectionDTO {
  therapist: TherapistDTO;
  selectedAt: string;
}

// =============================================================================
// Phase 3 — Booking & Scheduling
// =============================================================================

/** Validate an IANA time-zone id (e.g. "America/New_York") via Intl. */
export function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const SESSION_STATUSES = ['BOOKED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const REMINDER_CHANNELS = ['EMAIL', 'SMS', 'PUSH'] as const;
export type ReminderChannel = (typeof REMINDER_CHANNELS)[number];

// ─── Input schemas ─────────────────────────────────────────────────────────

export const bookSessionSchema = z.object({
  slotId: z.string().uuid(),
  // The member's IANA time zone, captured so reminders/displays use it.
  timezone: z.string().refine(isValidTimeZone, 'Invalid IANA time zone'),
  // Must be one of the therapist's offered formats (validated server-side).
  format: sessionFormatSchema,
  prepNote: z.string().max(2000).optional(),
});
export type BookSessionInput = z.infer<typeof bookSessionSchema>;

export const rescheduleSessionSchema = z.object({
  slotId: z.string().uuid(),
});
export type RescheduleSessionInput = z.infer<typeof rescheduleSessionSchema>;

export const cancelSessionSchema = z.object({
  reason: z.string().max(500).optional(),
});
export type CancelSessionInput = z.infer<typeof cancelSessionSchema>;

// ─── DTOs ──────────────────────────────────────────────────────────────────

export interface SlotDTO {
  id: string;
  /** UTC instant (ISO 8601). Clients render in the member's local time zone. */
  startsAt: string;
  durationMin: number;
}

/** Open slots grouped by local calendar day (in the requested time zone). */
export interface AvailabilityDayDTO {
  /** YYYY-MM-DD in the requested time zone. */
  date: string;
  slots: SlotDTO[];
}

// ─── Therapist-managed availability ────────────────────────────────────────

/** A therapist adds open slots for a local date + a set of times in their tz. */
export const addAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  times: z
    .array(z.string().regex(/^\d{2}:\d{2}$/, 'Expected HH:MM'))
    .min(1, 'Pick at least one time')
    .max(24),
  timezone: z.string().refine(isValidTimeZone, 'Invalid IANA time zone'),
  durationMin: z.number().int().min(15).max(180).default(50),
});
export type AddAvailabilityInput = z.infer<typeof addAvailabilitySchema>;

/**
 * A therapist schedules a session directly for a member they work with, at a
 * local date + time in the given tz. Becomes the member's next session.
 */
export const scheduleSessionSchema = z.object({
  memberId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Expected HH:MM'),
  timezone: z.string().refine(isValidTimeZone, 'Invalid IANA time zone'),
  format: sessionFormatSchema,
  durationMin: z.number().int().min(15).max(180).default(50),
  prepNote: z.string().max(2000).optional(),
});
export type ScheduleSessionInput = z.infer<typeof scheduleSessionSchema>;

export interface AvailabilitySlotDTO extends SlotDTO {
  status: 'OPEN' | 'BOOKED' | 'BLOCKED';
}

export interface SessionReminderDTO {
  channel: ReminderChannel;
  /** UTC instant the reminder is scheduled to send. */
  sendAt: string;
  status: 'SCHEDULED' | 'SENT' | 'CANCELLED';
}

export interface SessionDTO {
  id: string;
  therapist: TherapistDTO;
  /** UTC instant of the session start. */
  startsAt: string;
  durationMin: number;
  /** IANA time zone captured at booking. */
  timezone: string;
  /** How the session is delivered. */
  format: SessionFormat;
  status: SessionStatus;
  prepNote: string | null;
  /** A gentle pre-session prompt to reflect on. */
  prepPrompt: string;
  /** True if the most recent change happened inside the 24h policy window. */
  lateChange: boolean;
  reminders: SessionReminderDTO[];
  createdAt: string;
}

// =============================================================================
// Phase 4a — Async Messaging
// =============================================================================

/** Who authored a message — a thread is between a member and a therapist. */
export const messageSenderRoleSchema = z.enum(['MEMBER', 'THERAPIST']);
export type MessageSenderRole = z.infer<typeof messageSenderRoleSchema>;

export const startConversationSchema = z.object({
  therapistId: z.string().uuid(),
});
export type StartConversationInput = z.infer<typeof startConversationSchema>;

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(5000),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export interface MessageDTO {
  id: string;
  senderRole: MessageSenderRole;
  /** Decrypted plaintext (stored encrypted at rest). */
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface ConversationDTO {
  id: string;
  /** The member's user id in this pair (used by the therapist to assign work). */
  memberId: string;
  /** The therapist in the pair (for linking to their profile). */
  therapist: { slug: string; name: string; photoUrl: string | null };
  /** Display name of the *other* party, relative to the viewer. */
  counterpartName: string;
  lastMessageAt: string | null;
  /** Unread messages from the counterpart, for the viewer. */
  unreadCount: number;
  /** Plain-language reply-time expectation, shown to set expectations. */
  responseExpectation: string;
}

export interface ConversationThreadDTO {
  conversation: ConversationDTO;
  /** The viewer's role in this thread — the client aligns bubbles by this. */
  viewerRole: MessageSenderRole;
  messages: MessageDTO[];
  /** What may/may not be shared here (no file uploads yet). */
  attachmentsPolicy: string;
}

// =============================================================================
// Phase 5 — Self-Guided Tools
// =============================================================================
//
// Design principles baked into these shapes:
//   • Private by default — journal entries are never shared unless the member
//     explicitly opts in (`sharedWithTherapist`).
//   • Streak-free — no counters, streaks, or gamification fields anywhere. We
//     never pressure consistency.

// ─── Mood check-in (15-second) ─────────────────────────────────────────────

export const MOOD_MIN = 1;
export const MOOD_MAX = 5;

export const moodCheckInSchema = z.object({
  mood: z.number().int().min(MOOD_MIN).max(MOOD_MAX),
  note: z.string().max(500).optional(),
  factors: z.array(z.string().min(1).max(40)).max(10).default([]),
});
export type MoodCheckInInput = z.infer<typeof moodCheckInSchema>;

export interface MoodCheckInDTO {
  id: string;
  mood: number;
  note: string | null;
  factors: string[];
  createdAt: string;
}

// Suggested factor chips (free-form also allowed).
export const MOOD_FACTORS = ['Sleep', 'Work', 'Relationships', 'Health', 'Money', 'Other'] as const;

// ─── Journaling (guided + freeform, encrypted) ─────────────────────────────

export const journalKindSchema = z.enum(['GUIDED', 'FREEFORM']);
export type JournalKind = z.infer<typeof journalKindSchema>;

export const createJournalSchema = z.object({
  kind: journalKindSchema,
  prompt: z.string().max(500).optional(),
  body: z.string().trim().min(1, 'Write something first').max(20000),
});
export type CreateJournalInput = z.infer<typeof createJournalSchema>;

export const shareJournalSchema = z.object({ shared: z.boolean() });
export type ShareJournalInput = z.infer<typeof shareJournalSchema>;

export interface JournalEntryDTO {
  id: string;
  kind: JournalKind;
  prompt: string | null;
  body: string;
  sharedWithTherapist: boolean;
  createdAt: string;
  updatedAt: string;
}

export const JOURNAL_PROMPTS = [
  'What is one thing that felt hard today, and one that felt okay?',
  'Name an emotion you noticed today. Where did you feel it in your body?',
  'What would you say to a friend feeling the way you do right now?',
  'List three small things you’re grateful for, however ordinary.',
  'What is one gentle thing you can do for yourself tomorrow?',
] as const;

// ─── Exercise library ──────────────────────────────────────────────────────

export const EXERCISE_CATEGORIES = ['CBT', 'BREATHING', 'GROUNDING', 'MINDFULNESS'] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export interface ExerciseDTO {
  id: string;
  slug: string;
  title: string;
  category: ExerciseCategory;
  durationMin: number;
  summary: string;
  steps: string[];
}

export const completeExerciseSchema = z.object({
  note: z.string().max(1000).optional(),
});
export type CompleteExerciseInput = z.infer<typeof completeExerciseSchema>;

export interface ExerciseCompletionDTO {
  id: string;
  exercise: { slug: string; title: string; category: ExerciseCategory; durationMin: number };
  note: string | null;
  completedAt: string;
}

// ─── Therapist-assigned work ───────────────────────────────────────────────

export const assignmentKindSchema = z.enum(['EXERCISE', 'JOURNAL_PROMPT']);
export type AssignmentKind = z.infer<typeof assignmentKindSchema>;

export const ASSIGNMENT_STATUSES = ['ASSIGNED', 'COMPLETED'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const createAssignmentSchema = z
  .object({
    memberId: z.string().uuid(),
    kind: assignmentKindSchema,
    exerciseId: z.string().uuid().optional(),
    prompt: z.string().max(500).optional(),
    note: z.string().max(1000).optional(),
  })
  .refine((d) => (d.kind === 'EXERCISE' ? !!d.exerciseId : !!d.prompt), {
    message: 'EXERCISE assignments need an exerciseId; JOURNAL_PROMPT needs a prompt',
  });
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

export interface AssignmentDTO {
  id: string;
  kind: AssignmentKind;
  status: AssignmentStatus;
  note: string | null;
  prompt: string | null;
  exercise: ExerciseDTO | null;
  /** Counterpart display name relative to the viewer (member or therapist). */
  counterpartName: string;
  assignedAt: string;
  completedAt: string | null;
}

// ─── Care goals (therapist-set treatment goals) ────────────────────────────

export const CARE_GOAL_STATUSES = ['ACTIVE', 'ACHIEVED', 'PAUSED', 'DISCONTINUED'] as const;
export const careGoalStatusSchema = z.enum(CARE_GOAL_STATUSES);
export type CareGoalStatus = z.infer<typeof careGoalStatusSchema>;

export const createCareGoalSchema = z.object({
  memberId: z.string().uuid(),
  title: z.string().trim().min(1, 'Give the goal a title').max(200),
  description: z.string().trim().max(5000).optional(),
  targetDate: z.coerce.date().optional(),
  progressNote: z.string().trim().max(1000).optional(),
});
export type CreateCareGoalInput = z.infer<typeof createCareGoalSchema>;

export const updateCareGoalSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    status: careGoalStatusSchema.optional(),
    targetDate: z.coerce.date().nullable().optional(),
    progressNote: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });
export type UpdateCareGoalInput = z.infer<typeof updateCareGoalSchema>;

export interface CareGoalDTO {
  id: string;
  title: string;
  description: string | null;
  status: CareGoalStatus;
  progressNote: string | null;
  targetDate: string | null;
  /** Counterpart display name relative to the viewer (member or therapist). */
  counterpartName: string;
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// Therapist portal — a therapist's view of the members they work with
// =============================================================================

export interface ClientSummaryDTO {
  memberId: string;
  name: string;
  /** Next upcoming booked session with this therapist, if any. */
  nextSessionAt: string | null;
  openAssignments: number;
  unreadMessages: number;
  sharedJournalCount: number;
}

export interface ClientSessionDTO {
  id: string;
  startsAt: string;
  durationMin: number;
  status: SessionStatus;
}

export interface TherapistSessionDTO extends ClientSessionDTO {
  memberId: string;
  memberName: string;
}

export interface ClientDetailDTO {
  member: { id: string; name: string };
  /** Most recent screening bands (clinical context for the therapist). */
  latestBands: { gad7: SeverityBand | null; phq9: SeverityBand | null };
  sessions: ClientSessionDTO[];
  assignments: AssignmentDTO[];
  /** Journal entries the member chose to share — never private ones. */
  sharedJournals: JournalEntryDTO[];
}

// =============================================================================
// Admin — oversight views (SUPER_ADMIN only)
// =============================================================================

/** One member↔therapist match (the member's current chosen therapist). */
export interface AdminMatchDTO {
  /** therapist_selections row id. */
  id: string;
  matchedAt: string;
  member: { id: string; name: string; email: string; active: boolean };
  therapist: {
    id: string;
    name: string;
    title: string;
    slug: string;
    photoUrl: string | null;
  };
  /** Sessions booked between this member and therapist (any status). */
  sessionCount: number;
  /** Upcoming (booked, future) sessions between them. */
  upcomingSessionCount: number;
}

export interface AdminMatchesDTO {
  matches: AdminMatchDTO[];
  stats: {
    totalMatches: number;
    /** Distinct therapists with at least one matched member. */
    therapistsMatched: number;
    /** Total upcoming booked sessions across all matches. */
    upcomingSessions: number;
    /** Matches that have never booked a session yet. */
    matchesWithoutSession: number;
  };
}

// ─── Therapist roster & approval ────────────────────────────────────────

/** One therapist as the admin roster sees them — full profile, including unapproved. */
export interface AdminTherapistDTO {
  id: string;
  slug: string;
  name: string;
  title: string;
  credentials: string;
  bio: string;
  gender: TherapistGender;
  photoUrl: string | null;
  introVideoUrl: string | null;
  specialties: string[];
  modalities: string[];
  languages: string[];
  yearsExperience: number;
  city: string | null;
  region: string | null;
  country: string | null;
  sessionFormats: SessionFormat[];
  handlesHighAcuity: boolean;
  openSlots: number;
  /** Email of the linked login account, or null for seeded profiles without one. */
  email: string | null;
  /** Whether the profile is visible in client browse/matching. */
  active: boolean;
  acceptingNewClients: boolean;
  /** Members who currently have this therapist selected. */
  clientCount: number;
  createdAt: string;
}

export interface AdminTherapistsDTO {
  therapists: AdminTherapistDTO[];
  stats: {
    total: number;
    /** Signed up but not yet approved (active = false). */
    pendingReview: number;
    /** Approved and visible to clients. */
    live: number;
    /** Live and currently accepting new clients. */
    accepting: number;
  };
}

/**
 * Profile fields a therapist can edit about themselves — everything except
 * the listing (`active`) toggle, which is admin approval. All optional;
 * nullable strings accept null to clear the value.
 */
const therapistProfileUpdateFields = {
  acceptingNewClients: z.boolean().optional(),
  name: z.string().min(1, 'Name is required').max(160).optional(),
  title: z.string().max(160).optional(),
  credentials: z.string().max(120).optional(),
  bio: z.string().max(5000).optional(),
  gender: therapistGenderSchema.optional(),
  photoUrl: z.string().url('Must be a valid URL').max(1000).nullable().optional(),
  introVideoUrl: z.string().url('Must be a valid URL').max(1000).nullable().optional(),
  specialties: z.array(z.string().min(1).max(40)).max(20).optional(),
  modalities: z.array(z.string().min(1).max(40)).max(20).optional(),
  languages: z.array(z.string().min(1).max(40)).max(20).optional(),
  yearsExperience: z.number().int().min(0).max(80).optional(),
  city: z.string().max(120).nullable().optional(),
  region: z.string().max(120).nullable().optional(),
  country: z.string().max(80).nullable().optional(),
  sessionFormats: z.array(sessionFormatSchema).min(1, 'Offer at least one format').optional(),
  handlesHighAcuity: z.boolean().optional(),
  openSlots: z.number().int().min(0).max(99).optional(),
};

/** Self-service edits from the therapist portal. At least one field required. */
export const therapistProfileUpdateSchema = z
  .object(therapistProfileUpdateFields)
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });
export type TherapistProfileUpdateInput = z.infer<typeof therapistProfileUpdateSchema>;

/** Admin edits — every profile field plus the listing (approval) toggle. */
export const adminTherapistUpdateSchema = z
  .object({ active: z.boolean().optional(), ...therapistProfileUpdateFields })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });
export type AdminTherapistUpdateInput = z.infer<typeof adminTherapistUpdateSchema>;

/**
 * A therapist's own profile as the portal shows it — the same full shape the
 * admin roster uses (the email is their own account's).
 */
export type MyTherapistProfileDTO = AdminTherapistDTO;

/**
 * Operational drill-in for one match. Deliberately excludes clinical content
 * (screening answers, message bodies, journals) — admins see the relationship
 * and its logistics, not the member's clinical record.
 */
export interface AdminMatchDetailDTO {
  id: string;
  matchedAt: string;
  member: { id: string; name: string; email: string; active: boolean; joinedAt: string };
  therapist: {
    id: string;
    name: string;
    title: string;
    credentials: string;
    slug: string;
    photoUrl: string | null;
  };
  sessions: Array<{
    id: string;
    startsAt: string;
    durationMin: number;
    status: SessionStatus;
    format: string;
  }>;
  sessionStats: { total: number; upcoming: number; completed: number; cancelled: number };
  activity: {
    messageCount: number;
    lastMessageAt: string | null;
    careGoalCount: number;
    assignmentCount: number;
  };
}
