import { StrictMode } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import type { Request, Response } from 'express';
import { routes } from './routes';
import { AuthProvider } from './lib/auth';

interface RenderOpts {
  head: string;
  tail: string;
  /**
   * Modules to inject as `<script type="module">` tags during streaming.
   * In dev this is `/src/entry-client.tsx`; in prod the SSR middleware
   * resolves the hashed asset URL from the Vite manifest.
   */
  bootstrapModules?: string[];
}

interface HelmetContext {
  helmet?: HelmetServerState;
}

function expressToFetchRequest(req: Request): globalThis.Request {
  const protocol = req.protocol;
  const host = req.get('host') ?? 'localhost';
  const url = `${protocol}://${host}${req.originalUrl}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }

  return new globalThis.Request(url, {
    method: req.method,
    headers,
    body:
      req.method === 'GET' || req.method === 'HEAD'
        ? undefined
        : (req.body as BodyInit | null | undefined),
    // @ts-expect-error — duplex required in Node 18+ for streaming bodies
    duplex: 'half',
  });
}

export async function render(req: Request, res: Response, opts: RenderOpts): Promise<void> {
  const handler = createStaticHandler(routes);
  const fetchRequest = expressToFetchRequest(req);
  const context = await handler.query(fetchRequest);

  if (context instanceof globalThis.Response) {
    const location = context.headers.get('Location');
    if (location) {
      res.redirect(context.status, location);
      return;
    }
    res.status(context.status).end();
    return;
  }

  const router = createStaticRouter(handler.dataRoutes, context);
  const helmetContext: HelmetContext = {};

  let didError = false;

  const { pipe, abort } = renderToPipeableStream(
    <StrictMode>
      <HelmetProvider context={helmetContext}>
        <AuthProvider>
          <StaticRouterProvider router={router} context={context} />
        </AuthProvider>
      </HelmetProvider>
    </StrictMode>,
    {
      bootstrapModules: opts.bootstrapModules,
      onShellReady() {
        const helmet = helmetContext.helmet;
        const headTags = helmet
          ? [
              helmet.title.toString(),
              helmet.meta.toString(),
              helmet.link.toString(),
              helmet.script.toString(),
            ].join('')
          : '';

        const head = opts.head.replace('<!--app-head-->', headTags);

        res.status(didError ? 500 : (context.statusCode ?? 200));
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Transfer-Encoding', 'chunked');
        res.write(head);
        // React streams root content + bootstrap script + closes res on completion.
        // `tail` (closing tags) is not strictly needed — browsers tolerate missing
        // `</body></html>` and the bootstrap script is what makes JS run.
        pipe(res);
      },
      onShellError(err) {
        res.status(500).setHeader('Content-Type', 'text/html');
        res.send('<!doctype html><h1>Server Error</h1>');
         
        console.error('SSR shell error', err);
      },
      onError(err) {
        didError = true;
         
        console.error('SSR stream error', err);
      },
    },
  );

  // Safety timeout
  setTimeout(() => abort(), 10_000);
}
