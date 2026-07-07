import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { selectTherapistSchema, type RankedMatchDTO, type SelectionDTO } from '@izone/shared';
import { db, assessments, carePreferences, therapists, therapistSelections } from '../db/index.js';
import type { Instrument } from '../db/schema.js';
import { ok } from '../lib/api-helpers.js';
import { BadRequest, NotFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  rankTherapists,
  type GenderPreference,
  type MemberContext,
} from '../modules/matching/ranking.js';
import { toTherapistDTO } from '../modules/matching/dto.js';

export const matchingRouter = Router();

/** Most recent severity band for an instrument, or null if never taken. */
async function latestBand(userId: string, instrument: Instrument) {
  const [row] = await db
    .select({ band: assessments.severityBand })
    .from(assessments)
    .where(and(eq(assessments.userId, userId), eq(assessments.instrument, instrument)))
    .orderBy(desc(assessments.createdAt))
    .limit(1);
  return row?.band ?? null;
}

// ─── Ranked shortlist for the member (re-match = call again) ───────────────

matchingRouter.get('/matches', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.sub;
    const [gad7Band, phq9Band] = await Promise.all([
      latestBand(userId, 'GAD7'),
      latestBand(userId, 'PHQ9'),
    ]);
    const [prefs] = await db
      .select()
      .from(carePreferences)
      .where(eq(carePreferences.userId, userId))
      .limit(1);

    const ctx: MemberContext = {
      gad7Band,
      phq9Band,
      goals: prefs?.goals ?? [],
      preferredModalities: prefs?.preferredModalities ?? [],
      preferredTherapistGender:
        (prefs?.preferredTherapistGender as GenderPreference) ?? 'NO_PREFERENCE',
      city: prefs?.city ?? null,
      region: prefs?.region ?? null,
      country: prefs?.country ?? null,
      preferredSessionFormat:
        (prefs?.preferredSessionFormat as MemberContext['preferredSessionFormat']) ??
        'NO_PREFERENCE',
    };

    const pool = await db.select().from(therapists).where(eq(therapists.active, true));
    const matches: RankedMatchDTO[] = rankTherapists(ctx, pool).map((r) => ({
      therapist: toTherapistDTO(r.therapist),
      score: r.score,
      reasons: r.reasons,
    }));

    res.json(ok({ matches, screened: gad7Band !== null || phq9Band !== null }));
  } catch (err) {
    next(err);
  }
});

// ─── Current selection ─────────────────────────────────────────────────────

matchingRouter.get('/selection', requireAuth, async (req, res, next) => {
  try {
    const [sel] = await db
      .select()
      .from(therapistSelections)
      .where(eq(therapistSelections.userId, req.user!.sub))
      .limit(1);
    if (!sel) {
      res.json(ok({ selection: null }));
      return;
    }
    const [t] = await db
      .select()
      .from(therapists)
      .where(eq(therapists.id, sel.therapistId))
      .limit(1);
    if (!t) {
      res.json(ok({ selection: null }));
      return;
    }
    const selection: SelectionDTO = {
      therapist: toTherapistDTO(t),
      selectedAt: sel.updatedAt.toISOString(),
    };
    res.json(ok({ selection }));
  } catch (err) {
    next(err);
  }
});

// ─── Choose / change therapist (one current selection per member) ──────────

matchingRouter.post(
  '/selection',
  requireAuth,
  validate(selectTherapistSchema),
  async (req, res, next) => {
    try {
      const { therapistId } = req.body as { therapistId: string };
      const [t] = await db
        .select()
        .from(therapists)
        .where(and(eq(therapists.id, therapistId), eq(therapists.active, true)))
        .limit(1);
      if (!t) throw NotFound('Therapist not found');
      if (!t.acceptingNewClients) throw BadRequest('This therapist is not accepting new clients');

      const [sel] = await db
        .insert(therapistSelections)
        .values({ userId: req.user!.sub, therapistId })
        .onConflictDoUpdate({
          target: therapistSelections.userId,
          set: { therapistId, updatedAt: new Date() },
        })
        .returning();

      const selection: SelectionDTO = {
        therapist: toTherapistDTO(t),
        selectedAt: sel!.updatedAt.toISOString(),
      };
      res.status(201).json(ok(selection));
    } catch (err) {
      next(err);
    }
  },
);
