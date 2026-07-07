import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  DATABASE_URL: z.string().url(),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),

  // 32-byte (64 hex char) key for AES-256-GCM encryption of message bodies.
  // Generate with: openssl rand -hex 32
  MESSAGE_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'MESSAGE_ENCRYPTION_KEY must be 64 hex chars (32 bytes)'),

  PUBLIC_ORIGIN: z.string().url().default('http://localhost:3000'),

  STORAGE_DRIVER: z.enum(['local', 'r2']).default('local'),
  STORAGE_LOCAL_PATH: z.string().default('./uploads'),

  // Cookie SameSite policy for the refresh-token cookie.
  //   'lax'  — default, suitable for monolith deployments (API + frontend
  //            served from the same origin).
  //   'none' — required for split deployments where the API is on a
  //            different origin than the frontend (e.g. api.example.com
  //            ↔ www.example.com). Cookies still set `secure: true` in
  //            production so they only travel over HTTPS.
  COOKIE_SAMESITE: z.enum(['lax', 'none', 'strict']).default('lax'),

  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),
  SEED_ADMIN_NAME: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;

export const isProd = env.NODE_ENV === 'production';
export const isDev = env.NODE_ENV === 'development';
