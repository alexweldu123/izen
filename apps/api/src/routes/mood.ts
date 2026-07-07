import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { moodCheckInSchema, type MoodCheckInDTO } from '@izone/shared';
import { db, moodCheckIns, type MoodCheckIn } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

export const moodRouter = Router();

// Mood check-ins are always private to the member. Deliberately streak-free:
// we never return counters or consistency pressure.
function toDTO(m: MoodCheckIn): MoodCheckInDTO {
  return {
    id: m.id,
    mood: m.mood,
    note: m.note ?? null,
    factors: m.factors,
    createdAt: m.createdAt.toISOString(),
  };
}

moodRouter.post('/', requireAuth, validate(moodCheckInSchema), async (req, res, next) => {
  try {
    const { mood, note, factors } = req.body as { mood: number; note?: string; factors: string[] };
    const [row] = await db
      .insert(moodCheckIns)
      .values({ userId: req.user!.sub, mood, note: note ?? null, factors })
      .returning();
    res.status(201).json(ok(toDTO(row!)));
  } catch (err) {
    next(err);
  }
});

moodRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(moodCheckIns)
      .where(eq(moodCheckIns.userId, req.user!.sub))
      .orderBy(desc(moodCheckIns.createdAt))
      .limit(60);
    res.json(ok({ checkIns: rows.map(toDTO) }));
  } catch (err) {
    next(err);
  }
});
