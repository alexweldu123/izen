import { Router, type Request } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { createCareGoalSchema, updateCareGoalSchema, type CareGoalDTO } from '@izone/shared';
import { db, careGoals, therapists, users, type CareGoal } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { Forbidden, NotFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { hasTherapistMemberRelationship, therapistIdForUser } from '../lib/identity.js';

export const careGoalsRouter = Router();

function toDTO(g: CareGoal, counterpartName: string): CareGoalDTO {
  return {
    id: g.id,
    title: g.title,
    description: g.description ?? null,
    status: g.status,
    progressNote: g.progressNote ?? null,
    targetDate: g.targetDate?.toISOString() ?? null,
    counterpartName,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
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

// ─── Therapist sets a goal for a member they work with ─────────────────────

careGoalsRouter.post('/', requireAuth, validate(createCareGoalSchema), async (req, res, next) => {
  try {
    const therapistId = await therapistIdForUser(req.user!.sub);
    if (!therapistId) throw Forbidden('Only therapists can set care goals');
    const { memberId, title, description, targetDate, progressNote } = req.body as {
      memberId: string;
      title: string;
      description?: string;
      targetDate?: Date;
      progressNote?: string;
    };
    if (!(await hasTherapistMemberRelationship(therapistId, memberId))) {
      throw Forbidden('You can only set goals for members you work with');
    }

    const [g] = await db
      .insert(careGoals)
      .values({
        therapistId,
        memberId,
        title,
        description: description ?? null,
        targetDate: targetDate ?? null,
        progressNote: progressNote ?? null,
      })
      .returning();
    res.status(201).json(ok(toDTO(g!, await memberName(memberId))));
  } catch (err) {
    next(err);
  }
});

// ─── List care goals (role-scoped) ─────────────────────────────────────────

careGoalsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const therapistId = await therapistIdForUser(req.user!.sub);
    if (therapistId) {
      const rows = await db
        .select()
        .from(careGoals)
        .where(eq(careGoals.therapistId, therapistId))
        .orderBy(desc(careGoals.createdAt));
      const data = await Promise.all(rows.map(async (g) => toDTO(g, await memberName(g.memberId))));
      res.json(ok({ goals: data }));
    } else {
      const rows = await db
        .select()
        .from(careGoals)
        .where(eq(careGoals.memberId, req.user!.sub))
        .orderBy(desc(careGoals.createdAt));
      const data = await Promise.all(
        rows.map(async (g) => toDTO(g, await therapistName(g.therapistId))),
      );
      res.json(ok({ goals: data }));
    }
  } catch (err) {
    next(err);
  }
});

// ─── Therapist updates a goal they authored ────────────────────────────────

careGoalsRouter.patch(
  '/:id',
  requireAuth,
  validate(updateCareGoalSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const therapistId = await therapistIdForUser(req.user!.sub);
      if (!therapistId) throw Forbidden('Only therapists can edit care goals');
      const id = req.params.id;
      const [g] = await db
        .select()
        .from(careGoals)
        .where(and(eq(careGoals.id, id), eq(careGoals.therapistId, therapistId)))
        .limit(1);
      if (!g) throw NotFound('Care goal not found');

      const patch = req.body as {
        title?: string;
        description?: string | null;
        status?: CareGoal['status'];
        targetDate?: Date | null;
        progressNote?: string | null;
      };
      const [updated] = await db
        .update(careGoals)
        .set({
          ...(patch.title !== undefined && { title: patch.title }),
          ...(patch.description !== undefined && { description: patch.description }),
          ...(patch.status !== undefined && { status: patch.status }),
          ...(patch.targetDate !== undefined && { targetDate: patch.targetDate }),
          ...(patch.progressNote !== undefined && { progressNote: patch.progressNote }),
          updatedAt: new Date(),
        })
        .where(eq(careGoals.id, id))
        .returning();
      res.json(ok(toDTO(updated!, await memberName(g.memberId))));
    } catch (err) {
      next(err);
    }
  },
);

// ─── Therapist deletes a goal they authored ────────────────────────────────

careGoalsRouter.delete('/:id', requireAuth, async (req: Request<{ id: string }>, res, next) => {
  try {
    const therapistId = await therapistIdForUser(req.user!.sub);
    if (!therapistId) throw Forbidden('Only therapists can delete care goals');
    const [deleted] = await db
      .delete(careGoals)
      .where(and(eq(careGoals.id, req.params.id), eq(careGoals.therapistId, therapistId)))
      .returning();
    if (!deleted) throw NotFound('Care goal not found');
    res.json(ok({ id: deleted.id }));
  } catch (err) {
    next(err);
  }
});
