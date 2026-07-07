import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';

export const healthRouter = Router();

healthRouter.get('/healthz', async (_req, res, next) => {
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ ok: true, data: { status: 'healthy', timestamp: new Date().toISOString() } });
  } catch (err) {
    next(err);
  }
});

healthRouter.get('/readyz', (_req, res) => {
  res.json({ ok: true, data: { status: 'ready' } });
});
