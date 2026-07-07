import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { carePreferencesSchema, type CarePreferencesDTO } from '@izone/shared';
import { db, carePreferences, type CarePreferences } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

export const preferencesRouter = Router();

function toDTO(row: CarePreferences): CarePreferencesDTO {
  return {
    goals: row.goals,
    preferredModalities: row.preferredModalities,
    preferredTherapistGender:
      row.preferredTherapistGender as CarePreferencesDTO['preferredTherapistGender'],
    city: row.city ?? null,
    region: row.region ?? null,
    country: row.country ?? null,
    preferredSessionFormat:
      row.preferredSessionFormat as CarePreferencesDTO['preferredSessionFormat'],
    notes: row.notes ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ─── Read the member's care preferences (null if not set yet) ──────────────

preferencesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const [row] = await db
      .select()
      .from(carePreferences)
      .where(eq(carePreferences.userId, req.user!.sub))
      .limit(1);
    res.json(ok({ preferences: row ? toDTO(row) : null }));
  } catch (err) {
    next(err);
  }
});

// ─── Upsert care preferences (one mutable row per member) ──────────────────

preferencesRouter.put('/', requireAuth, validate(carePreferencesSchema), async (req, res, next) => {
  try {
    const input = req.body as ReturnType<typeof carePreferencesSchema.parse>;
    const [row] = await db
      .insert(carePreferences)
      .values({
        userId: req.user!.sub,
        goals: input.goals,
        preferredModalities: input.preferredModalities,
        preferredTherapistGender: input.preferredTherapistGender,
        city: input.city ?? null,
        region: input.region ?? null,
        country: input.country ?? null,
        preferredSessionFormat: input.preferredSessionFormat,
        notes: input.notes ?? null,
      })
      .onConflictDoUpdate({
        target: carePreferences.userId,
        set: {
          goals: input.goals,
          preferredModalities: input.preferredModalities,
          preferredTherapistGender: input.preferredTherapistGender,
          city: input.city ?? null,
          region: input.region ?? null,
          country: input.country ?? null,
          preferredSessionFormat: input.preferredSessionFormat,
          notes: input.notes ?? null,
        },
      })
      .returning();
    res.json(ok(toDTO(row!)));
  } catch (err) {
    next(err);
  }
});
