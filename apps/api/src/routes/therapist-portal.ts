import { Router, type Request } from 'express';
import { and, asc, count, desc, eq, gt, isNull } from 'drizzle-orm';
import {
  addAvailabilitySchema,
  scheduleSessionSchema,
  therapistProfileUpdateSchema,
  type AssignmentDTO,
  type AvailabilitySlotDTO,
  type ClientDetailDTO,
  type ClientSummaryDTO,
  type JournalEntryDTO,
  type MyTherapistProfileDTO,
  type TherapistProfileUpdateInput,
  type TherapistSessionDTO,
} from '@izone/shared';
import {
  db,
  assessments,
  assignments,
  conversations,
  exercises,
  journalEntries,
  messages,
  sessions,
  sessionReminders,
  sessionSlots,
  therapists,
  therapistSelections,
  users,
  type Assignment,
  type Instrument,
} from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { BadRequest, Conflict, Forbidden, NotFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { decryptText } from '../lib/crypto.js';
import { hasTherapistMemberRelationship, therapistIdForUser } from '../lib/identity.js';
import { toTherapistProfileDTO } from '../modules/therapists/profile-dto.js';
import { toExerciseDTO } from '../modules/tools/dto.js';
import { planReminders, wallTimeToUtc } from '../modules/sessions/scheduling.js';

export const therapistPortalRouter = Router();

// Every route here is therapist-only; the therapist id is derived from the
// authenticated user's linked therapist row.
async function requireTherapist(userId: string): Promise<string> {
  const id = await therapistIdForUser(userId);
  if (!id) throw Forbidden('This area is for therapists');
  return id;
}

async function latestBand(userId: string, instrument: Instrument) {
  const [row] = await db
    .select({ band: assessments.severityBand })
    .from(assessments)
    .where(and(eq(assessments.userId, userId), eq(assessments.instrument, instrument)))
    .orderBy(desc(assessments.createdAt))
    .limit(1);
  return row?.band ?? null;
}

async function buildAssignmentDTO(a: Assignment, counterpartName: string): Promise<AssignmentDTO> {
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

// ─── Roster: the members this therapist works with ─────────────────────────

// ─── My profile (self-service) ──────────────────────────────────────────────
// The therapist's own public profile: read it and edit everything except the
// listing (`active`) flag, which stays an admin approval.

async function profilePayload(
  t: typeof therapists.$inferSelect,
  userId: string,
): Promise<MyTherapistProfileDTO> {
  const [u] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const [c] = await db
    .select({ n: count() })
    .from(therapistSelections)
    .where(eq(therapistSelections.therapistId, t.id));
  return toTherapistProfileDTO(t, u?.email ?? null, Number(c?.n ?? 0));
}

therapistPortalRouter.get('/profile', requireAuth, async (req, res, next) => {
  try {
    const therapistId = await requireTherapist(req.user!.sub);
    const [row] = await db.select().from(therapists).where(eq(therapists.id, therapistId)).limit(1);
    if (!row) throw NotFound('Profile not found');
    res.json(ok(await profilePayload(row, req.user!.sub)));
  } catch (err) {
    next(err);
  }
});

therapistPortalRouter.patch(
  '/profile',
  requireAuth,
  validate(therapistProfileUpdateSchema),
  async (req, res, next) => {
    try {
      const therapistId = await requireTherapist(req.user!.sub);
      const input = req.body as TherapistProfileUpdateInput;
      // Schema keys map 1:1 onto therapist columns; copy only what was sent.
      const set: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input)) {
        if (value !== undefined) set[key] = value;
      }
      const [updated] = await db
        .update(therapists)
        .set(set as Partial<typeof therapists.$inferInsert>)
        .where(eq(therapists.id, therapistId))
        .returning();
      if (!updated) throw NotFound('Profile not found');
      res.json(ok(await profilePayload(updated, req.user!.sub)));
    } catch (err) {
      next(err);
    }
  },
);

therapistPortalRouter.get('/clients', requireAuth, async (req, res, next) => {
  try {
    const therapistId = await requireTherapist(req.user!.sub);

    // A member is a "client" if they selected this therapist, have a
    // conversation, or have booked a session.
    const [sels, convs, sess] = await Promise.all([
      db
        .select({ m: therapistSelections.userId })
        .from(therapistSelections)
        .where(eq(therapistSelections.therapistId, therapistId)),
      db
        .select({ m: conversations.memberId, id: conversations.id })
        .from(conversations)
        .where(eq(conversations.therapistId, therapistId)),
      db
        .select({ m: sessions.memberId })
        .from(sessions)
        .where(eq(sessions.therapistId, therapistId)),
    ]);

    const convByMember = new Map(convs.map((c) => [c.m, c.id]));
    const memberIds = [
      ...new Set([...sels.map((s) => s.m), ...convs.map((c) => c.m), ...sess.map((s) => s.m)]),
    ];
    const now = new Date();

    const clients: ClientSummaryDTO[] = await Promise.all(
      memberIds.map(async (memberId): Promise<ClientSummaryDTO> => {
        const [u] = await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, memberId))
          .limit(1);

        const [next] = await db
          .select({ startsAt: sessions.startsAt })
          .from(sessions)
          .where(
            and(
              eq(sessions.therapistId, therapistId),
              eq(sessions.memberId, memberId),
              eq(sessions.status, 'BOOKED'),
              gt(sessions.startsAt, now),
            ),
          )
          .orderBy(asc(sessions.startsAt))
          .limit(1);

        const [openA] = await db
          .select({ n: count() })
          .from(assignments)
          .where(
            and(
              eq(assignments.therapistId, therapistId),
              eq(assignments.memberId, memberId),
              eq(assignments.status, 'ASSIGNED'),
            ),
          );

        const [sharedJ] = await db
          .select({ n: count() })
          .from(journalEntries)
          .where(
            and(eq(journalEntries.userId, memberId), eq(journalEntries.sharedWithTherapist, true)),
          );

        let unread = 0;
        const convId = convByMember.get(memberId);
        if (convId) {
          const [u2] = await db
            .select({ n: count() })
            .from(messages)
            .where(
              and(
                eq(messages.conversationId, convId),
                eq(messages.senderRole, 'MEMBER'),
                isNull(messages.readAt),
              ),
            );
          unread = Number(u2?.n ?? 0);
        }

        return {
          memberId,
          name: u?.name ?? 'Member',
          nextSessionAt: next?.startsAt?.toISOString() ?? null,
          openAssignments: Number(openA?.n ?? 0),
          unreadMessages: unread,
          sharedJournalCount: Number(sharedJ?.n ?? 0),
        };
      }),
    );

    clients.sort((a, b) => a.name.localeCompare(b.name));
    res.json(ok({ clients }));
  } catch (err) {
    next(err);
  }
});

// ─── A single client's record (scoped to this therapist) ───────────────────

therapistPortalRouter.get(
  '/clients/:memberId',
  requireAuth,
  async (req: Request<{ memberId: string }>, res, next) => {
    try {
      const therapistId = await requireTherapist(req.user!.sub);
      const memberId = req.params.memberId;
      if (!(await hasTherapistMemberRelationship(therapistId, memberId))) {
        throw Forbidden('No care relationship with this member');
      }
      const [member] = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.id, memberId))
        .limit(1);
      if (!member) throw NotFound('Member not found');

      const [sessRows, asgRows, jrnRows, gad7, phq9] = await Promise.all([
        db
          .select()
          .from(sessions)
          .where(and(eq(sessions.therapistId, therapistId), eq(sessions.memberId, memberId)))
          .orderBy(desc(sessions.startsAt)),
        db
          .select()
          .from(assignments)
          .where(and(eq(assignments.therapistId, therapistId), eq(assignments.memberId, memberId)))
          .orderBy(desc(assignments.assignedAt)),
        db
          .select()
          .from(journalEntries)
          .where(
            and(eq(journalEntries.userId, memberId), eq(journalEntries.sharedWithTherapist, true)),
          )
          .orderBy(desc(journalEntries.createdAt)),
        latestBand(memberId, 'GAD7'),
        latestBand(memberId, 'PHQ9'),
      ]);

      const detail: ClientDetailDTO = {
        member: { id: member.id, name: member.name },
        latestBands: { gad7, phq9 },
        sessions: sessRows.map((s) => ({
          id: s.id,
          startsAt: s.startsAt.toISOString(),
          durationMin: s.durationMin,
          status: s.status,
        })),
        assignments: await Promise.all(asgRows.map((a) => buildAssignmentDTO(a, member.name))),
        sharedJournals: jrnRows.map(
          (e): JournalEntryDTO => ({
            id: e.id,
            kind: e.kind,
            prompt: e.prompt ?? null,
            body: decryptText(e.body),
            sharedWithTherapist: e.sharedWithTherapist,
            createdAt: e.createdAt.toISOString(),
            updatedAt: e.updatedAt.toISOString(),
          }),
        ),
      };
      res.json(ok(detail));
    } catch (err) {
      next(err);
    }
  },
);

// ─── This therapist's upcoming sessions (with member names) ────────────────

therapistPortalRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const therapistId = await requireTherapist(req.user!.sub);
    const now = new Date();
    const rows = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.therapistId, therapistId),
          gt(sessions.startsAt, now),
          eq(sessions.status, 'BOOKED'),
        ),
      )
      .orderBy(asc(sessions.startsAt));

    const data: TherapistSessionDTO[] = await Promise.all(
      rows.map(async (s) => {
        const [u] = await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, s.memberId))
          .limit(1);
        return {
          id: s.id,
          startsAt: s.startsAt.toISOString(),
          durationMin: s.durationMin,
          status: s.status,
          memberId: s.memberId,
          memberName: u?.name ?? 'Member',
        };
      }),
    );
    res.json(ok({ sessions: data }));
  } catch (err) {
    next(err);
  }
});

// ─── Therapist schedules a session directly for a member they work with ────
// Creates a confirmed BOOKED session (claiming an open slot at that time if one
// exists, otherwise reserving the time). It immediately becomes the member's
// next session via GET /api/sessions — no member action required.

therapistPortalRouter.post(
  '/sessions',
  requireAuth,
  validate(scheduleSessionSchema),
  async (req, res, next) => {
    try {
      const therapistId = await requireTherapist(req.user!.sub);
      const { memberId, date, time, timezone, format, durationMin, prepNote } = req.body as {
        memberId: string;
        date: string;
        time: string;
        timezone: string;
        format: 'ONLINE' | 'IN_PERSON';
        durationMin: number;
        prepNote?: string;
      };

      if (!(await hasTherapistMemberRelationship(therapistId, memberId))) {
        throw Forbidden('You can only schedule sessions for members you work with');
      }

      const [therapist] = await db
        .select({ active: therapists.active, sessionFormats: therapists.sessionFormats })
        .from(therapists)
        .where(eq(therapists.id, therapistId))
        .limit(1);
      if (!therapist?.active) throw Forbidden('Your therapist profile is inactive');
      if (!therapist.sessionFormats.includes(format)) {
        throw BadRequest(
          `You don't offer ${format === 'ONLINE' ? 'online' : 'in-person'} sessions`,
        );
      }

      const startsAt = wallTimeToUtc(date, time, timezone);
      const now = new Date();
      if (startsAt.getTime() <= now.getTime()) throw BadRequest('Pick a time in the future');

      const created = await db.transaction(async (tx) => {
        // Reserve the time: claim an existing open slot, or insert a booked one.
        let slotId: string;
        const [insertedSlot] = await tx
          .insert(sessionSlots)
          .values({ therapistId, startsAt, durationMin, status: 'BOOKED' })
          .onConflictDoNothing() // unique (therapist, starts_at)
          .returning({ id: sessionSlots.id });
        if (insertedSlot) {
          slotId = insertedSlot.id;
        } else {
          const [existing] = await tx
            .select()
            .from(sessionSlots)
            .where(
              and(eq(sessionSlots.therapistId, therapistId), eq(sessionSlots.startsAt, startsAt)),
            )
            .limit(1);
          if (!existing || existing.status !== 'OPEN') {
            throw Conflict('You already have something scheduled at that time');
          }
          const claimed = await tx
            .update(sessionSlots)
            .set({ status: 'BOOKED' })
            .where(and(eq(sessionSlots.id, existing.id), eq(sessionSlots.status, 'OPEN')))
            .returning({ id: sessionSlots.id });
          if (claimed.length === 0) throw Conflict('That time was just taken');
          slotId = claimed[0]!.id;
        }

        const [sess] = await tx
          .insert(sessions)
          .values({
            memberId,
            therapistId,
            slotId,
            startsAt,
            durationMin,
            timezone,
            format,
            status: 'BOOKED',
            prepNote: prepNote ?? null,
          })
          .returning();

        const plans = planReminders(startsAt, now);
        if (plans.length > 0) {
          await tx
            .insert(sessionReminders)
            .values(
              plans.map((p) => ({ sessionId: sess!.id, channel: p.channel, sendAt: p.sendAt })),
            );
        }
        return sess!;
      });

      const [u] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, memberId))
        .limit(1);
      const dto: TherapistSessionDTO = {
        id: created.id,
        startsAt: created.startsAt.toISOString(),
        durationMin: created.durationMin,
        status: created.status,
        memberId,
        memberName: u?.name ?? 'Member',
      };
      res.status(201).json(ok(dto));
    } catch (err) {
      next(err);
    }
  },
);

// ─── Availability management (the therapist's own open slots) ──────────────

therapistPortalRouter.get('/availability', requireAuth, async (req, res, next) => {
  try {
    const therapistId = await requireTherapist(req.user!.sub);
    const now = new Date();
    const rows = await db
      .select()
      .from(sessionSlots)
      .where(and(eq(sessionSlots.therapistId, therapistId), gt(sessionSlots.startsAt, now)))
      .orderBy(asc(sessionSlots.startsAt));
    const slots: AvailabilitySlotDTO[] = rows.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      durationMin: s.durationMin,
      status: s.status,
    }));
    res.json(ok({ slots }));
  } catch (err) {
    next(err);
  }
});

// Add open slots for a local date + set of times (in the therapist's tz).
therapistPortalRouter.post(
  '/availability',
  requireAuth,
  validate(addAvailabilitySchema),
  async (req, res, next) => {
    try {
      const therapistId = await requireTherapist(req.user!.sub);
      const { date, times, timezone, durationMin } = req.body as {
        date: string;
        times: string[];
        timezone: string;
        durationMin: number;
      };
      const now = Date.now();
      let created = 0;
      for (const time of times) {
        const startsAt = wallTimeToUtc(date, time, timezone);
        if (startsAt.getTime() <= now) continue; // never add a slot in the past
        const inserted = await db
          .insert(sessionSlots)
          .values({ therapistId, startsAt, durationMin, status: 'OPEN' })
          .onConflictDoNothing() // ignore duplicate (therapist, starts_at)
          .returning();
        if (inserted.length > 0) created += 1;
      }
      res.status(201).json(ok({ created }));
    } catch (err) {
      next(err);
    }
  },
);

// Remove an open slot (a booked slot must be cancelled via the session first).
therapistPortalRouter.delete(
  '/availability/:slotId',
  requireAuth,
  async (req: Request<{ slotId: string }>, res, next) => {
    try {
      const therapistId = await requireTherapist(req.user!.sub);
      const slotId = req.params.slotId;
      const [slot] = await db
        .select()
        .from(sessionSlots)
        .where(eq(sessionSlots.id, slotId))
        .limit(1);
      if (!slot || slot.therapistId !== therapistId) throw NotFound('Slot not found');
      if (slot.status === 'BOOKED') {
        throw BadRequest('This slot is booked — cancel the session before removing it');
      }
      await db.delete(sessionSlots).where(eq(sessionSlots.id, slotId));
      res.json(ok({ deleted: true }));
    } catch (err) {
      next(err);
    }
  },
);
