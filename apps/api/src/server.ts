import { mkdirSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { env, isProd } from './lib/env.js';
import { makeRateLimit } from './lib/rate-limit.js';
import { logger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { itemsRouter } from './routes/items.js';
import { screeningRouter } from './routes/screening.js';
import { safetyRouter } from './routes/safety.js';
import { preferencesRouter } from './routes/preferences.js';
import { therapistsRouter } from './routes/therapists.js';
import { matchingRouter } from './routes/matching.js';
import { sessionsRouter } from './routes/sessions.js';
import { conversationsRouter } from './routes/conversations.js';
import { moodRouter } from './routes/mood.js';
import { journalRouter } from './routes/journal.js';
import { exercisesRouter } from './routes/exercises.js';
import { assignmentsRouter } from './routes/assignments.js';
import { careGoalsRouter } from './routes/care-goals.js';
import { adminRouter } from './routes/admin.js';
import { therapistPortalRouter } from './routes/therapist-portal.js';
import { geoRouter } from './routes/geo.js';
import { attachSsr } from './ssr/middleware.js';

// Where uploaded files live on disk and the URL prefix they're served under.
// (The full media/storage subsystem is intentionally omitted from this
// scaffold — this keeps a place to drop static uploads when you add one.)
const UPLOADS_ROOT = path.resolve(process.cwd(), env.STORAGE_LOCAL_PATH);
const UPLOADS_URL_PREFIX = '/uploads';

async function bootstrap() {
  const app = express();

  // Trust proxy for real IPs behind a reverse proxy (Nginx/Cloudflare)
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // ───── Logging ─────────────────────────────────────────────────────────────
  app.use(
    pinoHttp({
      logger,
      customLogLevel: (_req, res) => (res.statusCode >= 500 ? 'error' : 'info'),
    }),
  );

  // ───── Security ────────────────────────────────────────────────────────────
  app.use(
    helmet({
      // CSP relaxed in dev for Vite HMR; tighten for production as needed.
      contentSecurityPolicy: isProd ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: env.PUBLIC_ORIGIN,
      credentials: true,
    }),
  );
  app.use(cookieParser());

  // ───── Body parsing ────────────────────────────────────────────────────────
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // ───── Global rate limit ───────────────────────────────────────────────────
  // makeRateLimit auto-skips non-production and loopback. Prod sees the full
  // 200 / 15 min per real IP; dev is unconstrained.
  app.use(
    '/api',
    makeRateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200,
    }),
  );

  // ───── Static uploads ──────────────────────────────────────────────────────
  mkdirSync(UPLOADS_ROOT, { recursive: true });
  app.use(
    UPLOADS_URL_PREFIX,
    express.static(UPLOADS_ROOT, {
      maxAge: isProd ? '30d' : 0,
      etag: true,
    }),
    // If the static middleware didn't serve a file, return 404 here so the
    // request doesn't fall through to the SSR middleware (which would render
    // the React app's HTML for every missing asset URL).
    (_req, res) => {
      res.status(404).json({
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Asset not found' },
      });
    },
  );

  // ───── API routes ──────────────────────────────────────────────────────────
  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/items', itemsRouter);
  app.use('/api/screening', screeningRouter);
  app.use('/api/safety', safetyRouter);
  app.use('/api/care-preferences', preferencesRouter);
  app.use('/api/therapists', therapistsRouter);
  app.use('/api/matching', matchingRouter);
  app.use('/api/sessions', sessionsRouter);
  app.use('/api/conversations', conversationsRouter);
  app.use('/api/mood', moodRouter);
  app.use('/api/journal', journalRouter);
  app.use('/api/exercises', exercisesRouter);
  app.use('/api/assignments', assignmentsRouter);
  app.use('/api/care-goals', careGoalsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/therapist', therapistPortalRouter);
  app.use('/api/geo', geoRouter);

  // 404 for unmatched API routes
  app.use('/api/*', notFoundHandler);

  // ───── SSR (mounted last; handles everything that isn't /api/*) ───────────
  await attachSsr(app);

  // ───── Error handler (last) ────────────────────────────────────────────────
  app.use(errorHandler);

  // ───── Start ───────────────────────────────────────────────────────────────
  app.listen(env.PORT, () => {
    logger.info(`🚀 Server listening on http://localhost:${env.PORT}`);
    logger.info(`   API:  http://localhost:${env.PORT}/api/healthz`);
    logger.info(`   Web:  http://localhost:${env.PORT}/`);
  });

  // Graceful shutdown
  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down...');
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
