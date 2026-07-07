import { Router, type Request } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, items, mediaAssets } from '../db/index.js';
import { NotFound } from '../lib/errors.js';
import { ok } from '../lib/api-helpers.js';
import { withCoverImage, coverFromJoinedRow } from '../lib/cover-image.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const itemsRouter = Router();

// ─── Validation schemas ────────────────────────────────────────────────────

const createItemSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be kebab-case'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  sortOrder: z.number().int().default(0),
  title: z.string().min(1).max(255),
  summary: z.string().max(500).nullish(),
  body: z.string().nullish(),
  coverImageId: z.string().uuid().nullish(),
  seoTitle: z.string().max(255).nullish(),
  seoDescription: z.string().max(500).nullish(),
  publishedAt: z.coerce.date().nullish(),
});

const updateItemSchema = createItemSchema.partial();

// ─── Public reads ──────────────────────────────────────────────────────────

itemsRouter.get('/', async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(items)
      .leftJoin(mediaAssets, eq(items.coverImageId, mediaAssets.id))
      .where(eq(items.status, 'PUBLISHED'))
      .orderBy(asc(items.sortOrder), asc(items.title));
    const data = rows.map((r) => withCoverImage(r.items, coverFromJoinedRow(r.media_assets)));
    res.json(ok({ items: data }));
  } catch (err) {
    next(err);
  }
});

itemsRouter.get('/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug;
    if (!slug) throw NotFound('Item not found');
    const [row] = await db
      .select()
      .from(items)
      .leftJoin(mediaAssets, eq(items.coverImageId, mediaAssets.id))
      .where(and(eq(items.slug, slug), eq(items.status, 'PUBLISHED')))
      .limit(1);
    if (!row) throw NotFound('Item not found');
    res.json(ok(withCoverImage(row.items, coverFromJoinedRow(row.media_assets))));
  } catch (err) {
    next(err);
  }
});

// ─── Protected writes (SUPER_ADMIN or EDITOR) ───────────────────────────────

itemsRouter.post(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN', 'EDITOR'),
  validate(createItemSchema),
  async (req, res, next) => {
    try {
      const input = req.body as z.infer<typeof createItemSchema>;
      await db.insert(items).values(input);
      const [created] = await db.select().from(items).where(eq(items.slug, input.slug)).limit(1);
      res.status(201).json(ok(created));
    } catch (err) {
      next(err);
    }
  },
);

itemsRouter.patch(
  '/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'EDITOR'),
  validate(updateItemSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Item not found');
      const input = req.body as z.infer<typeof updateItemSchema>;
      await db.update(items).set(input).where(eq(items.id, id));
      const [updated] = await db.select().from(items).where(eq(items.id, id)).limit(1);
      if (!updated) throw NotFound('Item not found');
      res.json(ok(updated));
    } catch (err) {
      next(err);
    }
  },
);

itemsRouter.delete(
  '/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'EDITOR'),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Item not found');
      await db.delete(items).where(eq(items.id, id));
      res.json(ok({ deleted: true }));
    } catch (err) {
      next(err);
    }
  },
);
