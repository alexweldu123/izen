import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be set to run drizzle-kit');
}

// Strip non-libpq query params (e.g. Prisma-style `?schema=public`) so the
// Postgres driver doesn't reject them as unrecognized connection parameters.
const url = new URL(process.env.DATABASE_URL);
url.search = '';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: url.toString() },
  verbose: true,
  strict: true,
});
