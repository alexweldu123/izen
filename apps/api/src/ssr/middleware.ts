import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Express, Request, Response } from 'express';
import { env, isProd } from '../lib/env.js';
import { logger } from '../lib/logger.js';
import { loadTemplate, splitTemplate } from './template.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paths relative to the api package
const WEB_ROOT = path.resolve(__dirname, '../../../web');
const WEB_DIST = path.resolve(WEB_ROOT, 'dist');
const TEMPLATE_DEV = path.resolve(WEB_ROOT, 'index.html');
const TEMPLATE_PROD = path.resolve(WEB_DIST, 'client/index.html');
const VITE_MANIFEST = path.resolve(WEB_DIST, 'client/.vite/manifest.json');
const SERVER_ENTRY_PROD = path.resolve(WEB_DIST, 'server/entry-server.js');

interface ViteManifestEntry {
  file: string;
  isEntry?: boolean;
  imports?: string[];
  css?: string[];
}
type ViteManifest = Record<string, ViteManifestEntry>;

interface ServerRenderModule {
  render: (
    req: Request,
    res: Response,
    opts: { head: string; tail: string; bootstrapModules?: string[] },
  ) => Promise<void> | void;
}

export async function attachSsr(app: Express): Promise<void> {
  if (isProd) {
    await attachProd(app);
  } else {
    await attachDev(app);
  }
}

async function attachDev(app: Express): Promise<void> {
  const { createServer: createViteServer } = await import('vite');

  const vite = await createViteServer({
    root: WEB_ROOT,
    server: { middlewareMode: true, hmr: { port: 24678 } },
    appType: 'custom',
  });

  app.use(vite.middlewares);

  app.use(async (req, res, next) => {
    // Anything under /api/* shouldn't reach here — but guard anyway
    if (req.path.startsWith('/api/')) return next();

    try {
      let templateHtml = await loadTemplate(TEMPLATE_DEV, false);
      templateHtml = await vite.transformIndexHtml(req.originalUrl, templateHtml);
      const { head, tail } = splitTemplate(templateHtml);

      const mod = (await vite.ssrLoadModule('/src/entry-server.tsx')) as ServerRenderModule;
      await mod.render(req, res, {
        head,
        tail,
        // In dev, Vite serves /src/entry-client.tsx directly.
        bootstrapModules: ['/src/entry-client.tsx'],
      });
    } catch (err) {
      vite.ssrFixStacktrace(err as Error);
      logger.error({ err, path: req.path }, 'SSR dev render failed');
      next(err);
    }
  });

  logger.info('SSR attached in DEV mode (Vite middleware)');
}

async function attachProd(app: Express): Promise<void> {
  // When the API is deployed on its own (frontend hosted separately), there is
  // no web build alongside it. Detect that and run API-only instead of
  // crashing on the missing SSR template/bundle.
  if (!existsSync(TEMPLATE_PROD) || !existsSync(SERVER_ENTRY_PROD)) {
    attachApiOnly(app);
    return;
  }

  const express = await import('express');
  const compression = (await import('compression')).default;

  app.use(compression());
  app.use(
    '/assets',
    express.default.static(path.resolve(WEB_DIST, 'client/assets'), {
      maxAge: '1y',
      immutable: true,
    }),
  );
  app.use(
    express.default.static(path.resolve(WEB_DIST, 'client'), {
      index: false,
      maxAge: '1h',
    }),
  );

  const templateHtml = await loadTemplate(TEMPLATE_PROD, true);
  // Vite hoists the entry script into `<head>` of the built `index.html`.
  // React's `bootstrapModules` also injects a script tag during streaming,
  // so we'd otherwise emit two `<script type="module" src="/assets/...">`
  // tags for the same URL. ES modules dedupe by URL, but stripping the
  // static one keeps the document clean and avoids relying on browser
  // dedup semantics.
  const stripped = templateHtml.replace(
    /\s*<script\s+type="module"[^>]*src="\/assets\/[^"]+"[^>]*><\/script>/g,
    '',
  );
  const { head, tail } = splitTemplate(stripped);

  const mod = (await import(SERVER_ENTRY_PROD)) as ServerRenderModule;
  const bootstrapModules = await resolveBootstrapModules();

  app.use(async (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    try {
      await mod.render(req, res, { head, tail, bootstrapModules });
    } catch (err) {
      logger.error({ err, path: req.path }, 'SSR prod render failed');
      next(err);
    }
  });

  logger.info({ bootstrapModules }, 'SSR attached in PROD mode (built bundle)');
}

// API-only fallback used when no web build is present. API routes are matched
// upstream of this middleware; anything else is a visitor who reached the API
// host by mistake, so send them to the frontend.
function attachApiOnly(app: Express): void {
  app.use((req: Request, res: Response) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Not found' },
      });
      return;
    }
    res.redirect(302, env.PUBLIC_ORIGIN);
  });

  logger.info({ frontend: env.PUBLIC_ORIGIN }, 'SSR skipped — running API-only (no web build)');
}

// Read Vite's client manifest and resolve the hashed bootstrap entry. Vite
// uses `index.html` as the rollup entry; the `<script src="src/entry-client.tsx">`
// inside it is bundled into the resulting main chunk (e.g. `index-CYuWXdVt.js`).
// Returns the URL list to pass as `bootstrapModules`, or `undefined` if the
// manifest cannot be read — in which case prod pages would render without JS,
// so we log a warning to make the failure visible.
async function resolveBootstrapModules(): Promise<string[] | undefined> {
  try {
    const raw = await readFile(VITE_MANIFEST, 'utf-8');
    const manifest = JSON.parse(raw) as ViteManifest;
    const entry = manifest['index.html'];
    if (!entry?.file) {
      logger.warn('Vite manifest has no index.html entry; client JS will not load');
      return undefined;
    }
    return [`/${entry.file}`];
  } catch (err) {
    logger.warn(
      { err, path: VITE_MANIFEST },
      'Could not read Vite manifest — run `npm run build -w @izone/web` first',
    );
    return undefined;
  }
}
