import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set');
  // Strip non-libpq query params (e.g. Prisma-style `?schema=public`).
  const url = new URL(process.env.DATABASE_URL);
  url.search = '';
  const client = postgres(url.toString(), { max: 1 });
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: './drizzle' });
  await client.end();
  console.log('✓ Migrations applied');
}

main().catch((err) => {
  console.error('✗ Migration failed:', err);
  process.exit(1);
});
