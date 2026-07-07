import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import type { UserRole } from '@izone/shared';
import { db, refreshTokens, type User } from '../db/index.js';
import { env } from './env.js';
import { parseDurationMs } from './duration.js';

export const REFRESH_COOKIE = 'refresh_token';
export const REFRESH_COOKIE_PATH = '/api/auth';

/** A cryptographically-random opaque refresh token (only the hash is stored). */
export function generateRawToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 of the raw token — what we persist and look up by. */
export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export function refreshTtlMs(): number {
  return parseDurationMs(env.JWT_REFRESH_TTL);
}

export function signAccessToken(user: User): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role as UserRole },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL } as jwt.SignOptions,
  );
}

export function setRefreshCookie(res: Response, raw: string): void {
  res.cookie(REFRESH_COOKIE, raw, {
    httpOnly: true,
    // `secure` must be true when SameSite=None — browsers reject otherwise.
    // We also force-secure in production regardless of SameSite.
    secure: env.NODE_ENV === 'production' || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    maxAge: refreshTtlMs(),
    path: REFRESH_COOKIE_PATH,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
}

/** Insert a fresh refresh token into a (possibly new) family and return the raw value. */
export async function issueRefreshToken(opts: {
  userId: string;
  familyId: string;
  req: Request;
}): Promise<string> {
  const raw = generateRawToken();
  const tokenHash = hashToken(raw);
  const expiresAt = new Date(Date.now() + refreshTtlMs());
  await db.insert(refreshTokens).values({
    userId: opts.userId,
    familyId: opts.familyId,
    tokenHash,
    expiresAt,
    userAgent: opts.req.headers['user-agent']?.slice(0, 500) ?? null,
    ipAddress: opts.req.ip?.slice(0, 45) ?? null,
  });
  return raw;
}

/** Public-safe projection of a user record (never exposes the password hash). */
export function publicUser(u: User) {
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}
