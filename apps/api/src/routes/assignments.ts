import { Router, type Request } from 'express';
import { desc, eq } from 'drizzle-orm';
import { createAssignmentSchema, type AssignmentDTO } from '@izone/shared';
import { db, assignments, exercises, therapists, users, type Assignment } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { Forbidden, NotFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { hasTherapistMemberRelationship, therapistIdForUser } from '../lib/identity.js';
import { toExerciseDTO } from '../modules/tools/dto.js';

export const assignmentsRouter = Router();

async function buildDTO(a: Assignment, counterpartName: string): Promise<AssignmentDTO> {
  let exercise = null;
  if (a.exerciseId) {
    const [e] = await db.select().from(exercises).where(eq(exercises.id, a.exerciseId)).limit(1);
    exercise = e ? toExerciseDTO(e) : null;
  }
  return {
    id: a.id,
    kind: a.kind,
    status: a.status,
    note: a.note ?? null,
    prompt: a.prompt ?? null,
    exercise,
    counterpartName,
    assignedAt: a.assignedAt.toISOString(),
    completedAt: a.completedAt?.toISOString() ?? null,
  };
}

async function memberName(memberId: string): Promise<string> {
  const [m] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, memberId))
    .limit(1);
  return m?.name ?? 'Member';
}
async function therapistName(therapistId: string): Promise<string> {
  const [t] = await db
    .select({ name: therapists.name })
    .from(therapists)
    .where(eq(therapists.id, therapistId))
    .limit(1);
  return t?.name ?? 'Therapist';
}

// ─── Therapist assigns work to a member they work with ─────────────────────

assignmentsRouter.post(
  '/',
  requireAuth,
  validate(createAssignmentSchema),
  async (req, res, next) => {
    try {
      const therapistId = await therapistIdForUser(req.user!.sub);
      if (!therapistId) throw Forbidden('Only therapists can assign work');
      const { memberId, kind, exerciseId, prompt, note } = req.body as {
        memberId: string;
        kind: 'EXERCISE' | 'JOURNAL_PROMPT';
        exerciseId?: string;
        prompt?: string;
        note?: string;
      };
      if (!(await hasTherapistMemberRelationship(therapistId, memberId))) {
        throw Forbidden('You can only assign work to members you work with');
      }
      if (kind === 'EXERCISE') {
        const [e] = await db.select().from(exercises).where(eq(exercises.id, exerciseId!)).limit(1);
        if (!e) throw NotFound('Exercise not found');
      }

      const [a] = await db
        .insert(assignments)
        .values({
          therapistId,
          memberId,
          kind,
          exerciseId: kind === 'EXERCISE' ? exerciseId! : null,
          prompt: kind === 'JOURNAL_PROMPT' ? (prompt ?? null) : null,
          note: note ?? null,
        })
        .returning();
      res.status(201).json(ok(await buildDTO(a!, await memberName(memberId))));
    } catch (err) {
      next(err);
    }
  },
);

// ─── List assignments (role-scoped) ────────────────────────────────────────

assignmentsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const therapistId = await therapistIdForUser(req.user!.sub);
    if (therapistId) {
      const rows = await db
        .select()
        .from(assignments)
        .where(eq(assignments.therapistId, therapistId))
        .orderBy(desc(assignments.assignedAt));
      const data = await Promise.all(
        rows.map((a) =>
          buildDTO(a, '').then(async (d) => ({
            ...d,
            counterpartName: await memberName(a.memberId),
          })),
        ),
      );
      res.json(ok({ assignments: data }));
    } else {
      const rows = await db
        .select()
        .from(assignments)
        .where(eq(assignments.memberId, req.user!.sub))
        .orderBy(desc(assignments.assignedAt));
      const data = await Promise.all(
        rows.map((a) =>
          buildDTO(a, '').then(async (d) => ({
            ...d,
            counterpartName: await therapistName(a.therapistId),
          })),
        ),
      );
      res.json(ok({ assignments: data }));
    }
  } catch (err) {
    next(err);
  }
});

// ─── Member marks an assignment complete ───────────────────────────────────

assignmentsRouter.post(
  '/:id/complete',
  requireAuth,
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Assignment not found');
      const [a] = await db.select().from(assignments).where(eq(assignments.id, id)).limit(1);
      if (!a || a.memberId !== req.user!.sub) throw NotFound('Assignment not found');
      const [updated] = await db
        .update(assignments)
        .set({ status: 'COMPLETED', completedAt: a.completedAt ?? new Date() })
        .where(eq(assignments.id, id))
        .returning();
      res.json(ok(await buildDTO(updated!, await therapistName(a.therapistId))));
    } catch (err) {
      next(err);
    }
  },
);
