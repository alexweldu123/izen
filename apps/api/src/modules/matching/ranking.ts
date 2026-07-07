import type { SeverityBand } from '../../db/schema.js';

// ─────────────────────────────────────────────────────────────────────────────
// Deterministic care-matching ranker.
//
// Pure and side-effect free so it can be unit-tested and audited. Given a
// member's context (assessment severity + goals + preferences) and a pool of
// therapists, it produces a stable, explainable ranking. Same inputs always
// yield the same order (ties broken deterministically).
//
// ⚠️  The weights and goal→specialty mappings are engineering defaults; the
//     clinical appropriateness of any matching logic needs clinician review.
// ─────────────────────────────────────────────────────────────────────────────

export type GenderPreference = 'NO_PREFERENCE' | 'FEMALE' | 'MALE' | 'NONBINARY';
export type SessionFormatPreference = 'NO_PREFERENCE' | 'ONLINE' | 'IN_PERSON';

export interface MemberContext {
  gad7Band: SeverityBand | null;
  phq9Band: SeverityBand | null;
  goals: string[];
  preferredModalities: string[];
  preferredTherapistGender: GenderPreference;
  // Location + format are optional; absent values simply don't contribute.
  city?: string | null;
  region?: string | null;
  country?: string | null;
  preferredSessionFormat?: SessionFormatPreference;
}

/** The therapist fields the ranker needs. Routes pass full rows (T extends this). */
export interface TherapistForRanking {
  id: string;
  gender: string;
  specialties: string[];
  modalities: string[];
  handlesHighAcuity: boolean;
  acceptingNewClients: boolean;
  openSlots: number;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  sessionFormats?: string[];
}

export interface RankedTherapist<T> {
  therapist: T;
  score: number;
  reasons: string[];
}

// Scoring weights (relative importance of each signal).
const W = {
  specialty: 10,
  acuity: 12,
  sameRegion: 9, // same state/region — matters for licensure
  gender: 8,
  modality: 6,
  sameCity: 6, // proximity, esp. for in-person
  format: 6,
  sameCountry: 2,
  availabilityPerSlot: 0.5,
  base: 1,
};

const sameText = (a?: string | null, b?: string | null): boolean =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// Therapists default to online-only when no formats are set (matches the DB default).
const offersFormat = (t: TherapistForRanking, fmt: 'ONLINE' | 'IN_PERSON'): boolean =>
  (t.sessionFormats ?? ['ONLINE']).includes(fmt);

/**
 * Format is a hard eligibility gate, not just a score boost:
 *  • IN_PERSON  → the therapist must offer in-person AND be in the member's
 *    region (licensure + proximity). With no member region we can only require
 *    the in-person capability. Proximity within the region still boosts (city).
 *  • ONLINE     → the therapist must offer online; location is irrelevant.
 *  • NO_PREFERENCE → no gate; location stays a soft signal.
 */
export function eligibleForFormat(t: TherapistForRanking, ctx: MemberContext): boolean {
  switch (ctx.preferredSessionFormat) {
    case 'IN_PERSON':
      if (!offersFormat(t, 'IN_PERSON')) return false;
      return ctx.region ? sameText(ctx.region, t.region) : true;
    case 'ONLINE':
      return offersFormat(t, 'ONLINE');
    default:
      return true;
  }
}

const ELEVATED: SeverityBand[] = ['MODERATE', 'MODERATELY_SEVERE', 'SEVERE'];
const HIGH: SeverityBand[] = ['MODERATELY_SEVERE', 'SEVERE'];

// Member goals map onto therapist specialties (the shared focus-area vocab).
const GOAL_TO_SPECIALTY: Record<string, string> = {
  'Reduce anxiety': 'Anxiety',
  'Improve mood': 'Depression',
  'Better sleep': 'Sleep',
  'Manage stress': 'Stress',
  'Process grief': 'Grief',
  'Build relationships': 'Relationships',
};

/** The focus areas a member needs, derived from assessment bands + goals. */
export function deriveFocusAreas(ctx: MemberContext): string[] {
  const set = new Set<string>();
  if (ctx.gad7Band && ELEVATED.includes(ctx.gad7Band)) set.add('Anxiety');
  if (ctx.phq9Band && ELEVATED.includes(ctx.phq9Band)) set.add('Depression');
  for (const g of ctx.goals) {
    const mapped = GOAL_TO_SPECIALTY[g];
    if (mapped) set.add(mapped);
  }
  // Stable order for deterministic reason strings.
  return [...set].sort();
}

/** Whether the member's symptoms warrant a higher-acuity clinician. */
export function isHighAcuity(ctx: MemberContext): boolean {
  return (
    (ctx.gad7Band !== null && HIGH.includes(ctx.gad7Band)) ||
    (ctx.phq9Band !== null && HIGH.includes(ctx.phq9Band))
  );
}

function intersect(a: string[], b: string[]): string[] {
  const setB = new Set(b);
  return a.filter((x) => setB.has(x));
}

function scoreOne<T extends TherapistForRanking>(
  t: T,
  ctx: MemberContext,
  focusAreas: string[],
  highAcuity: boolean,
): RankedTherapist<T> {
  let score = W.base;
  const reasons: string[] = [];

  const matchedSpecialties = intersect(focusAreas, t.specialties);
  if (matchedSpecialties.length > 0) {
    score += matchedSpecialties.length * W.specialty;
    reasons.push(`Specializes in ${matchedSpecialties.join(', ')}`);
  }

  const matchedModalities = intersect(ctx.preferredModalities, t.modalities);
  if (matchedModalities.length > 0) {
    score += matchedModalities.length * W.modality;
    reasons.push(`Offers ${matchedModalities.join(', ')}`);
  }

  if (
    ctx.preferredTherapistGender !== 'NO_PREFERENCE' &&
    t.gender === ctx.preferredTherapistGender
  ) {
    score += W.gender;
    reasons.push('Matches your therapist preference');
  }

  if (highAcuity && t.handlesHighAcuity) {
    score += W.acuity;
    reasons.push('Experienced with higher-acuity needs');
  }

  // Location: same region (licensure) and same city (proximity) both help; a
  // shared country is a weak fallback when the region differs. Online sessions
  // are location-independent, so location contributes nothing there.
  if (ctx.preferredSessionFormat !== 'ONLINE') {
    const sameRegion = sameText(ctx.region, t.region);
    const sameCity = sameText(ctx.city, t.city);
    if (sameRegion) {
      score += W.sameRegion;
      reasons.push(`Licensed in your area (${t.region})`);
    }
    if (sameCity) {
      score += W.sameCity;
      reasons.push(`Near you in ${t.city}`);
    } else if (!sameRegion && sameText(ctx.country, t.country)) {
      score += W.sameCountry;
    }
  }

  // Preferred session format (online / in-person).
  if (
    ctx.preferredSessionFormat &&
    ctx.preferredSessionFormat !== 'NO_PREFERENCE' &&
    t.sessionFormats?.includes(ctx.preferredSessionFormat)
  ) {
    score += W.format;
    reasons.push(
      ctx.preferredSessionFormat === 'ONLINE'
        ? 'Offers online sessions'
        : 'Offers in-person sessions',
    );
  }

  if (t.openSlots > 0) {
    score += t.openSlots * W.availabilityPerSlot;
    reasons.push('Has availability now');
  }

  return { therapist: t, score, reasons };
}

/**
 * Rank a pool of therapists for a member. Only therapists accepting new clients
 * are considered. Sorted by score desc, then more availability, then id (stable).
 */
export function rankTherapists<T extends TherapistForRanking>(
  ctx: MemberContext,
  pool: T[],
): RankedTherapist<T>[] {
  const focusAreas = deriveFocusAreas(ctx);
  const highAcuity = isHighAcuity(ctx);
  return pool
    .filter((t) => t.acceptingNewClients)
    .filter((t) => eligibleForFormat(t, ctx))
    .map((t) => scoreOne(t, ctx, focusAreas, highAcuity))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.therapist.openSlots - a.therapist.openSlots ||
        (a.therapist.id < b.therapist.id ? -1 : a.therapist.id > b.therapist.id ? 1 : 0),
    );
}
