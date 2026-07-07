import { Router, type Request } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { completeExerciseSchema, type ExerciseCompletionDTO } from '@izone/shared';
import { db, assignments, exerciseCompletions, exercises } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { NotFound } from '../lib/errors.js';
import { encryptText } from '../lib/crypto.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { toExerciseDTO } from '../modules/tools/dto.js';

export const exercisesRouter = Router();

// ─── Public catalog (filter by category + max duration) ────────────────────

exercisesRouter.get('/', async (req, res, next) => {
  try {
    let rows = await db
      .select()
      .from(exercises)
      .where(eq(exercises.active, true))
      .orderBy(asc(exercises.durationMin));

    const category = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;
    const maxDuration = req.query['maxDuration']
      ? parseInt(String(req.query['maxDuration']), 10)
      : undefined;
    if (category) rows = rows.filter((e) => e.category === category);
    if (maxDuration && Number.isFinite(maxDuration)) {
      rows = rows.filter((e) => e.durationMin <= maxDuration);
    }
    res.json(ok({ exercises: rows.map(toExerciseDTO) }));
  } catch (err) {
    next(err);
  }
});

exercisesRouter.get('/:slug', async (req: Request<{ slug: string }>, res, next) => {
  try {
    const slug = req.params.slug;
    if (!slug) throw NotFound('Exercise not found');
    const [e] = await db
      .select()
      .from(exercises)
      .where(and(eq(exercises.slug, slug), eq(exercises.active, true)))
      .limit(1);
    if (!e) throw NotFound('Exercise not found');
    res.json(ok(toExerciseDTO(e)));
  } catch (err) {
    next(err);
  }
});

// ─── Record a completion (auth); auto-completes a matching assignment ──────

exercisesRouter.post(
  '/:id/complete',
  requireAuth,
  validate(completeExerciseSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Exercise not found');
      const [e] = await db.select().from(exercises).where(eq(exercises.id, id)).limit(1);
      if (!e) throw NotFound('Exercise not found');
      const { note } = req.body as { note?: string };

      const completion = await db.transaction(async (tx) => {
        const [c] = await tx
          .insert(exerciseCompletions)
          .values({
            userId: req.user!.sub,
            exerciseId: e.id,
            note: note ? encryptText(note) : null,
          })
          .returning();
        // If a therapist assigned this exercise, mark that assignment done.
        await tx
          .update(assignments)
          .set({ status: 'COMPLETED', completedAt: new Date() })
          .where(
            and(
              eq(assignments.memberId, req.user!.sub),
              eq(assignments.kind, 'EXERCISE'),
              eq(assignments.exerciseId, e.id),
              eq(assignments.status, 'ASSIGNED'),
            ),
          );
        return c!;
      });

      const dto: ExerciseCompletionDTO = {
        id: completion.id,
        exercise: {
          slug: e.slug,
          title: e.title,
          category: e.category,
          durationMin: e.durationMin,
        },
        note: note ?? null,
        completedAt: completion.completedAt.toISOString(),
      };
      res.status(201).json(ok(dto));
    } catch (err) {
      next(err);
    }
  },
);
