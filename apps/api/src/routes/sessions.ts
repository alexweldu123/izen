import { Router, type Request } from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  bookSessionSchema,
  cancelSessionSchema,
  rescheduleSessionSchema,
  type SessionDTO,
} from '@izone/shared';
import {
  db,
  sessionReminders,
  sessions,
  sessionSlots,
  therapists,
  type Session,
  type SessionReminder,
} from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { BadRequest, Conflict, NotFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { isLateChange, planReminders } from '../modules/sessions/scheduling.js';
import { toSessionDTO } from '../modules/sessions/dto.js';

export const sessionsRouter = Router();

// Re-load a session with its therapist + reminders and shape it as a DTO.
async function sessionDTOById(id: string): Promise<SessionDTO> {
  const [s] = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
  if (!s) throw NotFound('Session not found');
  const [t] = await db.select().from(therapists).where(eq(therapists.id, s.therapistId)).limit(1);
  const reminders = await db
    .select()
    .from(sessionReminders)
    .where(eq(sessionReminders.sessionId, s.id));
  return toSessionDTO(s, t!, reminders);
}

/** Insert the scheduled reminders for a session (skips any in the past). */
async function scheduleReminders(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  sessionId: string,
  startsAt: Date,
  now: Date,
) {
  const plans = planReminders(startsAt, now);
  if (plans.length === 0) return;
  await tx
    .insert(sessionReminders)
    .values(plans.map((p) => ({ sessionId, channel: p.channel, sendAt: p.sendAt })));
}

// ─── Book a session ────────────────────────────────────────────────────────

sessionsRouter.post('/', requireAuth, validate(bookSessionSchema), async (req, res, next) => {
  try {
    const { slotId, timezone, format, prepNote } = req.body as {
      slotId: string;
      timezone: string;
      format: 'ONLINE' | 'IN_PERSON';
      prepNote?: string;
    };

    const [slot] = await db.select().from(sessionSlots).where(eq(sessionSlots.id, slotId)).limit(1);
    if (!slot) throw NotFound('Time slot not found');
    if (slot.status !== 'OPEN') throw Conflict('That time slot is no longer available');

    const [therapist] = await db
      .select()
      .from(therapists)
      .where(and(eq(therapists.id, slot.therapistId), eq(therapists.active, true)))
      .limit(1);
    if (!therapist) throw NotFound('Therapist not found');
    if (!therapist.sessionFormats.includes(format)) {
      throw BadRequest(
        `This therapist doesn't offer ${format === 'ONLINE' ? 'online' : 'in-person'} sessions`,
      );
    }

    const now = new Date();
    const created = await db.transaction(async (tx) => {
      // Atomically claim the slot — only succeeds if it's still OPEN.
      const claimed = await tx
        .update(sessionSlots)
        .set({ status: 'BOOKED' })
        .where(and(eq(sessionSlots.id, slot.id), eq(sessionSlots.status, 'OPEN')))
        .returning();
      if (claimed.length === 0) throw Conflict('That time slot was just taken');

      const [session] = await tx
        .insert(sessions)
        .values({
          memberId: req.user!.sub,
          therapistId: slot.therapistId,
          slotId: slot.id,
          startsAt: slot.startsAt,
          durationMin: slot.durationMin,
          timezone,
          format,
          prepNote: prepNote ?? null,
          status: 'BOOKED',
        })
        .returning();

      await scheduleReminders(tx, session!.id, slot.startsAt, now);
      return session!;
    });

    res.status(201).json(ok(await sessionDTOById(created.id)));
  } catch (err) {
    next(err);
  }
});

// ─── List the member's sessions (upcoming + past) ──────────────────────────

sessionsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(sessions)
      .where(eq(sessions.memberId, req.user!.sub))
      .orderBy(desc(sessions.startsAt));
    if (rows.length === 0) {
      res.json(ok({ sessions: [] }));
      return;
    }

    const therapistIds = [...new Set(rows.map((r) => r.therapistId))];
    const sessionIds = rows.map((r) => r.id);
    const [therapistRows, reminderRows] = await Promise.all([
      db.select().from(therapists).where(inArray(therapists.id, therapistIds)),
      db.select().from(sessionReminders).where(inArray(sessionReminders.sessionId, sessionIds)),
    ]);
    const therapistById = new Map(therapistRows.map((t) => [t.id, t]));
    const remindersBySession = new Map<string, SessionReminder[]>();
    for (const r of reminderRows) {
      const list = remindersBySession.get(r.sessionId);
      if (list) list.push(r);
      else remindersBySession.set(r.sessionId, [r]);
    }

    const data = rows.map((s) =>
      toSessionDTO(s, therapistById.get(s.therapistId)!, remindersBySession.get(s.id) ?? []),
    );
    res.json(ok({ sessions: data }));
  } catch (err) {
    next(err);
  }
});

sessionsRouter.get('/:id', requireAuth, async (req: Request<{ id: string }>, res, next) => {
  try {
    const id = req.params.id;
    if (!id) throw NotFound('Session not found');
    const [s] = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
    if (!s || s.memberId !== req.user!.sub) throw NotFound('Session not found');
    res.json(ok(await sessionDTOById(id)));
  } catch (err) {
    next(err);
  }
});

// ─── Helper: load a member's active (BOOKED) session or fail ───────────────

async function loadBookedSession(id: string, memberId: string): Promise<Session> {
  const [s] = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
  if (!s || s.memberId !== memberId) throw NotFound('Session not found');
  if (s.status !== 'BOOKED') throw BadRequest('Only an upcoming session can be changed');
  return s;
}

// ─── Reschedule to a new slot (same therapist) ─────────────────────────────

sessionsRouter.post(
  '/:id/reschedule',
  requireAuth,
  validate(rescheduleSessionSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Session not found');
      const session = await loadBookedSession(id, req.user!.sub);
      const { slotId } = req.body as { slotId: string };

      const [newSlot] = await db
        .select()
        .from(sessionSlots)
        .where(eq(sessionSlots.id, slotId))
        .limit(1);
      if (!newSlot) throw NotFound('Time slot not found');
      if (newSlot.therapistId !== session.therapistId) {
        throw BadRequest('Choose another time with the same therapist, or book a new session');
      }
      if (newSlot.id === session.slotId) throw BadRequest('That is already your session time');
      if (newSlot.status !== 'OPEN') throw Conflict('That time slot is no longer available');

      const now = new Date();
      // "Late" is judged against the *current* appointment time.
      const late = isLateChange(now, session.startsAt);

      await db.transaction(async (tx) => {
        const claimed = await tx
          .update(sessionSlots)
          .set({ status: 'BOOKED' })
          .where(and(eq(sessionSlots.id, newSlot.id), eq(sessionSlots.status, 'OPEN')))
          .returning();
        if (claimed.length === 0) throw Conflict('That time slot was just taken');

        // Free the old slot.
        await tx
          .update(sessionSlots)
          .set({ status: 'OPEN' })
          .where(eq(sessionSlots.id, session.slotId));

        await tx
          .update(sessions)
          .set({ slotId: newSlot.id, startsAt: newSlot.startsAt, lateChange: late })
          .where(eq(sessions.id, session.id));

        // Replace reminders: cancel old scheduled ones, schedule for the new time.
        await tx
          .update(sessionReminders)
          .set({ status: 'CANCELLED' })
          .where(
            and(
              eq(sessionReminders.sessionId, session.id),
              eq(sessionReminders.status, 'SCHEDULED'),
            ),
          );
        await scheduleReminders(tx, session.id, newSlot.startsAt, now);
      });

      res.json(ok(await sessionDTOById(session.id)));
    } catch (err) {
      next(err);
    }
  },
);

// ─── Cancel ────────────────────────────────────────────────────────────────

sessionsRouter.post(
  '/:id/cancel',
  requireAuth,
  validate(cancelSessionSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Session not found');
      const session = await loadBookedSession(id, req.user!.sub);
      const { reason } = req.body as { reason?: string };
      const late = isLateChange(new Date(), session.startsAt);

      await db.transaction(async (tx) => {
        await tx
          .update(sessions)
          .set({ status: 'CANCELLED', cancelReason: reason ?? null, lateChange: late })
          .where(eq(sessions.id, session.id));
        await tx
          .update(sessionSlots)
          .set({ status: 'OPEN' })
          .where(eq(sessionSlots.id, session.slotId));
        await tx
          .update(sessionReminders)
          .set({ status: 'CANCELLED' })
          .where(
            and(
              eq(sessionReminders.sessionId, session.id),
              eq(sessionReminders.status, 'SCHEDULED'),
            ),
          );
      });

      res.json(ok(await sessionDTOById(session.id)));
    } catch (err) {
      next(err);
    }
  },
);
