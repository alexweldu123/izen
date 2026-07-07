import { Router, type Request } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { createJournalSchema, shareJournalSchema, type JournalEntryDTO } from '@izone/shared';
import { db, journalEntries, type JournalEntry } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { Forbidden, NotFound } from '../lib/errors.js';
import { decryptText, encryptText } from '../lib/crypto.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { hasTherapistMemberRelationship, therapistIdForUser } from '../lib/identity.js';

export const journalRouter = Router();

function toDTO(e: JournalEntry): JournalEntryDTO {
  return {
    id: e.id,
    kind: e.kind,
    prompt: e.prompt ?? null,
    body: decryptText(e.body),
    sharedWithTherapist: e.sharedWithTherapist,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

// ─── Create an entry (body encrypted; private by default) ──────────────────

journalRouter.post('/', requireAuth, validate(createJournalSchema), async (req, res, next) => {
  try {
    const { kind, prompt, body } = req.body as {
      kind: 'GUIDED' | 'FREEFORM';
      prompt?: string;
      body: string;
    };
    const [row] = await db
      .insert(journalEntries)
      .values({
        userId: req.user!.sub,
        kind,
        prompt: prompt ?? null,
        body: encryptText(body.trim()),
        // sharedWithTherapist defaults to false — private by default.
      })
      .returning();
    res.status(201).json(ok(toDTO(row!)));
  } catch (err) {
    next(err);
  }
});

// ─── List the member's own entries ─────────────────────────────────────────

journalRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, req.user!.sub))
      .orderBy(desc(journalEntries.createdAt));
    res.json(ok({ entries: rows.map(toDTO) }));
  } catch (err) {
    next(err);
  }
});

// ─── Therapist: read a member's *shared* entries (privacy boundary) ────────
// Returns only entries the member explicitly shared, and only if the therapist
// has a care relationship with them.

journalRouter.get(
  '/shared/:memberId',
  requireAuth,
  async (req: Request<{ memberId: string }>, res, next) => {
    try {
      const therapistId = await therapistIdForUser(req.user!.sub);
      if (!therapistId) throw Forbidden('Only therapists can view shared entries');
      const memberId = req.params.memberId;
      if (!(await hasTherapistMemberRelationship(therapistId, memberId))) {
        throw Forbidden('No care relationship with this member');
      }
      const rows = await db
        .select()
        .from(journalEntries)
        .where(
          and(eq(journalEntries.userId, memberId), eq(journalEntries.sharedWithTherapist, true)),
        )
        .orderBy(desc(journalEntries.createdAt));
      res.json(ok({ entries: rows.map(toDTO) }));
    } catch (err) {
      next(err);
    }
  },
);

// ─── Toggle sharing of one's own entry ─────────────────────────────────────

journalRouter.post(
  '/:id/share',
  requireAuth,
  validate(shareJournalSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Entry not found');
      const [entry] = await db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.id, id))
        .limit(1);
      if (!entry || entry.userId !== req.user!.sub) throw NotFound('Entry not found');
      const { shared } = req.body as { shared: boolean };
      const [updated] = await db
        .update(journalEntries)
        .set({ sharedWithTherapist: shared })
        .where(eq(journalEntries.id, id))
        .returning();
      res.json(ok(toDTO(updated!)));
    } catch (err) {
      next(err);
    }
  },
);
