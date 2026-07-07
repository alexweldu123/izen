import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../lib/env.js';
import * as schema from './schema.js';

// Strip non-libpq query params (e.g. Prisma-style `?schema=public`) so the
// Postgres driver doesn't reject them as unrecognized connection parameters.
const connectionUrl = (() => {
  const u = new URL(env.DATABASE_URL);
  u.search = '';
  return u.toString();
})();

const globalForDb = globalThis as unknown as { client?: ReturnType<typeof postgres> };

export const client = globalForDb.client ?? postgres(connectionUrl, { max: 10 });

if (env.NODE_ENV !== 'production') globalForDb.client = client;

export const db = drizzle(client, { schema });
export type DB = typeof db;
export * from './schema.js';
