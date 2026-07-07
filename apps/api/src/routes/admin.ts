import { Router, type Request } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import {
  adminTherapistUpdateSchema,
  type AdminMatchDTO,
  type AdminMatchesDTO,
  type AdminMatchDetailDTO,
  type AdminTherapistsDTO,
  type AdminTherapistUpdateInput,
} from '@izone/shared';
import {
  db,
  assignments,
  careGoals,
  conversations,
  messages,
  sessions,
  therapists,
  therapistSelections,
  users,
} from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { NotFound } from '../lib/errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { toTherapistProfileDTO } from '../modules/therapists/profile-dto.js';

export const adminRouter = Router();

// Everything under /api/admin is SUPER_ADMIN-only oversight.

// ─── Therapist roster & approval ────────────────────────────────────────────
// Self-registered therapists start unlisted (active = false); this is where an
// admin reviews and flips them live. Also covers pausing/unlisting later on.

adminRouter.get('/therapists', requireAuth, requireRole('SUPER_ADMIN'), async (_req, res, next) => {
  try {
    const rows = await db
      .select({ therapist: therapists, email: users.email })
      .from(therapists)
      .leftJoin(users, eq(users.id, therapists.userId))
      .orderBy(asc(therapists.active), desc(therapists.createdAt));

    const counts = await db
      .select({ therapistId: therapistSelections.therapistId, n: sql<number>`count(*)::int` })
      .from(therapistSelections)
      .groupBy(therapistSelections.therapistId);
    const countById = new Map(counts.map((c) => [c.therapistId, c.n]));

    const list = rows.map((r) =>
      toTherapistProfileDTO(r.therapist, r.email ?? null, countById.get(r.therapist.id) ?? 0),
    );

    const stats: AdminTherapistsDTO['stats'] = {
      total: list.length,
      pendingReview: list.filter((t) => !t.active).length,
      live: list.filter((t) => t.active).length,
      accepting: list.filter((t) => t.active && t.acceptingNewClients).length,
    };

    res.json(ok({ therapists: list, stats } satisfies AdminTherapistsDTO));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/therapists/:id',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  validate(adminTherapistUpdateSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const input = req.body as AdminTherapistUpdateInput;
      // Schema keys map 1:1 onto therapist columns, and validation has already
      // stripped anything else — copy over only the fields that were sent.
      const set: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input)) {
        if (value !== undefined) set[key] = value;
      }
      const [updated] = await db
        .update(therapists)
        .set(set as Partial<typeof therapists.$inferInsert>)
        .where(eq(therapists.id, req.params.id))
        .returning();
      if (!updated) throw NotFound('Therapist not found');

      const [account] = updated.userId
        ? await db
            .select({ email: users.email })
            .from(users)
            .where(eq(users.id, updated.userId))
            .limit(1)
        : [];
      const [count] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(therapistSelections)
        .where(eq(therapistSelections.therapistId, updated.id));

      res.json(ok(toTherapistProfileDTO(updated, account?.email ?? null, count?.n ?? 0)));
    } catch (err) {
      next(err);
    }
  },
);

// ─── All member↔therapist matches ──────────────────────────────────────────

adminRouter.get('/matches', requireAuth, requireRole('SUPER_ADMIN'), async (_req, res, next) => {
  try {
    const rows = await db
      .select({
        id: therapistSelections.id,
        matchedAt: therapistSelections.createdAt,
        memberId: users.id,
        memberName: users.name,
        memberEmail: users.email,
        memberActive: users.active,
        therapistId: therapists.id,
        therapistName: therapists.name,
        therapistTitle: therapists.title,
        therapistSlug: therapists.slug,
        therapistPhotoUrl: therapists.photoUrl,
      })
      .from(therapistSelections)
      .innerJoin(users, eq(users.id, therapistSelections.userId))
      .innerJoin(therapists, eq(therapists.id, therapistSelections.therapistId))
      .orderBy(desc(therapistSelections.createdAt));

    // Session activity per (member, therapist) pair, in one grouped pass.
    const counts = await db
      .select({
        memberId: sessions.memberId,
        therapistId: sessions.therapistId,
        total: sql<number>`count(*)::int`,
        upcoming: sql<number>`(count(*) filter (where ${sessions.status} = 'BOOKED' and ${sessions.startsAt} > now()))::int`,
      })
      .from(sessions)
      .groupBy(sessions.memberId, sessions.therapistId);

    const countByPair = new Map(counts.map((c) => [`${c.memberId}:${c.therapistId}`, c]));

    const matches: AdminMatchDTO[] = rows.map((r) => {
      const c = countByPair.get(`${r.memberId}:${r.therapistId}`);
      return {
        id: r.id,
        matchedAt: r.matchedAt.toISOString(),
        member: {
          id: r.memberId,
          name: r.memberName,
          email: r.memberEmail,
          active: r.memberActive,
        },
        therapist: {
          id: r.therapistId,
          name: r.therapistName,
          title: r.therapistTitle,
          slug: r.therapistSlug,
          photoUrl: r.therapistPhotoUrl ?? null,
        },
        sessionCount: c?.total ?? 0,
        upcomingSessionCount: c?.upcoming ?? 0,
      };
    });

    const stats: AdminMatchesDTO['stats'] = {
      totalMatches: matches.length,
      therapistsMatched: new Set(matches.map((m) => m.therapist.id)).size,
      upcomingSessions: matches.reduce((n, m) => n + m.upcomingSessionCount, 0),
      matchesWithoutSession: matches.filter((m) => m.sessionCount === 0).length,
    };

    res.json(ok({ matches, stats } satisfies AdminMatchesDTO));
  } catch (err) {
    next(err);
  }
});

// ─── One match, drilled in (operational, not clinical) ─────────────────────

adminRouter.get(
  '/matches/:id',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const [row] = await db
        .select({
          id: therapistSelections.id,
          matchedAt: therapistSelections.createdAt,
          memberId: users.id,
          memberName: users.name,
          memberEmail: users.email,
          memberActive: users.active,
          memberJoinedAt: users.createdAt,
          therapistId: therapists.id,
          therapistName: therapists.name,
          therapistTitle: therapists.title,
          therapistCredentials: therapists.credentials,
          therapistSlug: therapists.slug,
          therapistPhotoUrl: therapists.photoUrl,
        })
        .from(therapistSelections)
        .innerJoin(users, eq(users.id, therapistSelections.userId))
        .innerJoin(therapists, eq(therapists.id, therapistSelections.therapistId))
        .where(eq(therapistSelections.id, req.params.id))
        .limit(1);
      if (!row) throw NotFound('Match not found');

      const pair = and(
        eq(sessions.memberId, row.memberId),
        eq(sessions.therapistId, row.therapistId),
      );
      const sessionRows = await db
        .select({
          id: sessions.id,
          startsAt: sessions.startsAt,
          durationMin: sessions.durationMin,
          status: sessions.status,
          format: sessions.format,
        })
        .from(sessions)
        .where(pair)
        .orderBy(desc(sessions.startsAt));

      const now = Date.now();
      const sessionStats = {
        total: sessionRows.length,
        upcoming: sessionRows.filter((s) => s.status === 'BOOKED' && s.startsAt.getTime() > now)
          .length,
        completed: sessionRows.filter((s) => s.status === 'COMPLETED').length,
        cancelled: sessionRows.filter((s) => s.status === 'CANCELLED').length,
      };

      // Conversation activity — counts and last-activity only, never message bodies.
      const [conv] = await db
        .select({ id: conversations.id, lastMessageAt: conversations.lastMessageAt })
        .from(conversations)
        .where(
          and(
            eq(conversations.memberId, row.memberId),
            eq(conversations.therapistId, row.therapistId),
          ),
        )
        .limit(1);
      let messageCount = 0;
      if (conv) {
        const [c] = await db
          .select({ n: sql<number>`count(*)::int` })
          .from(messages)
          .where(eq(messages.conversationId, conv.id));
        messageCount = c?.n ?? 0;
      }

      const [[goals], [assigned]] = await Promise.all([
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(careGoals)
          .where(
            and(eq(careGoals.memberId, row.memberId), eq(careGoals.therapistId, row.therapistId)),
          ),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(assignments)
          .where(
            and(
              eq(assignments.memberId, row.memberId),
              eq(assignments.therapistId, row.therapistId),
            ),
          ),
      ]);

      const detail: AdminMatchDetailDTO = {
        id: row.id,
        matchedAt: row.matchedAt.toISOString(),
        member: {
          id: row.memberId,
          name: row.memberName,
          email: row.memberEmail,
          active: row.memberActive,
          joinedAt: row.memberJoinedAt.toISOString(),
        },
        therapist: {
          id: row.therapistId,
          name: row.therapistName,
          title: row.therapistTitle,
          credentials: row.therapistCredentials,
          slug: row.therapistSlug,
          photoUrl: row.therapistPhotoUrl ?? null,
        },
        sessions: sessionRows.map((s) => ({
          id: s.id,
          startsAt: s.startsAt.toISOString(),
          durationMin: s.durationMin,
          status: s.status,
          format: s.format,
        })),
        sessionStats,
        activity: {
          messageCount,
          lastMessageAt: conv?.lastMessageAt?.toISOString() ?? null,
          careGoalCount: goals?.n ?? 0,
          assignmentCount: assigned?.n ?? 0,
        },
      };

      res.json(ok(detail));
    } catch (err) {
      next(err);
    }
  },
);
