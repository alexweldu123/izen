import { Router, type Request } from 'express';
import { and, asc, eq, gt, lt } from 'drizzle-orm';
import { isValidTimeZone, therapistBrowseQuerySchema, type SlotDTO } from '@izone/shared';
import { db, sessionSlots, therapists } from '../db/index.js';
import { ok, paginated } from '../lib/api-helpers.js';
import { BadRequest, NotFound } from '../lib/errors.js';
import { toTherapistDTO } from '../modules/matching/dto.js';
import { groupByLocalDay } from '../modules/sessions/scheduling.js';

export const therapistsRouter = Router();

// Therapist profiles are public marketing content (no PHI) — browse and view
// without auth. The dataset is small, so specialty/modality/text filters run in
// memory after a single active-rows query.

therapistsRouter.get('/', async (req, res, next) => {
  try {
    // req.query is read-only in Express 5, so parse without the validate()
    // middleware (which reassigns) and read from parsed.data directly.
    const parsed = therapistBrowseQuerySchema.safeParse(req.query);
    if (!parsed.success) throw BadRequest('Invalid query', parsed.error.flatten());
    const { specialty, modality, gender, q, page, limit } = parsed.data;

    let rows = await db.select().from(therapists).where(eq(therapists.active, true));

    if (gender) rows = rows.filter((t) => t.gender === gender);
    if (specialty) rows = rows.filter((t) => t.specialties.includes(specialty));
    if (modality) rows = rows.filter((t) => t.modalities.includes(modality));
    if (q) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (t) =>
          t.name.toLowerCase().includes(needle) ||
          t.title.toLowerCase().includes(needle) ||
          t.bio.toLowerCase().includes(needle) ||
          t.specialties.some((s) => s.toLowerCase().includes(needle)),
      );
    }

    // Accepting therapists first, then alphabetical — deterministic.
    rows.sort(
      (a, b) =>
        Number(b.acceptingNewClients) - Number(a.acceptingNewClients) ||
        a.name.localeCompare(b.name),
    );

    const total = rows.length;
    const start = (page - 1) * limit;
    const items = rows.slice(start, start + limit).map(toTherapistDTO);
    res.json(ok(paginated(items, page, limit, total)));
  } catch (err) {
    next(err);
  }
});

// ─── Open availability for a therapist (public; grouped by the member's tz) ─

therapistsRouter.get('/:slug/availability', async (req: Request<{ slug: string }>, res, next) => {
  try {
    const slug = req.params.slug;
    if (!slug) throw NotFound('Therapist not found');
    const [t] = await db
      .select()
      .from(therapists)
      .where(and(eq(therapists.slug, slug), eq(therapists.active, true)))
      .limit(1);
    if (!t) throw NotFound('Therapist not found');

    const tzRaw = typeof req.query['tz'] === 'string' ? req.query['tz'] : 'UTC';
    const tz = isValidTimeZone(tzRaw) ? tzRaw : 'UTC';
    let days = parseInt(String(req.query['days'] ?? '14'), 10);
    if (!Number.isFinite(days) || days < 1) days = 14;
    days = Math.min(days, 60);

    const now = new Date();
    const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const slots = await db
      .select()
      .from(sessionSlots)
      .where(
        and(
          eq(sessionSlots.therapistId, t.id),
          eq(sessionSlots.status, 'OPEN'),
          gt(sessionSlots.startsAt, now),
          lt(sessionSlots.startsAt, until),
        ),
      )
      .orderBy(asc(sessionSlots.startsAt));

    const days_ = groupByLocalDay(slots, tz).map(({ date, items }) => ({
      date,
      slots: items.map(
        (s): SlotDTO => ({
          id: s.id,
          startsAt: s.startsAt.toISOString(),
          durationMin: s.durationMin,
        }),
      ),
    }));

    res.json(ok({ therapist: toTherapistDTO(t), timezone: tz, days: days_ }));
  } catch (err) {
    next(err);
  }
});

therapistsRouter.get('/:slug', async (req: Request<{ slug: string }>, res, next) => {
  try {
    const slug = req.params.slug;
    if (!slug) throw NotFound('Therapist not found');
    const [row] = await db
      .select()
      .from(therapists)
      .where(and(eq(therapists.slug, slug), eq(therapists.active, true)))
      .limit(1);
    if (!row) throw NotFound('Therapist not found');
    res.json(ok(toTherapistDTO(row)));
  } catch (err) {
    next(err);
  }
});
