import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { registerSchema } from '@izone/shared';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { db, consentRecords, refreshTokens, therapists, users } from '../db/index.js';
import { Conflict, Unauthorized } from '../lib/errors.js';
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  hashToken,
  issueRefreshToken,
  publicUser,
  refreshTtlMs,
  generateRawToken,
  setRefreshCookie,
  signAccessToken,
} from '../lib/auth-tokens.js';

export const authRouter = Router();

// Defined inline so the API has no hard dependency on a shared export. If you
// keep a `@izone/shared` package, move this schema there and import it instead.
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

// ─── Routes ──────────────────────────────────────────────────────────────

// Stable, URL-safe profile key derived from the therapist's name. The random
// suffix keeps two "Jane Doe"s from colliding without an extra uniqueness query.
function therapistSlug(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${base || 'therapist'}-${randomUUID().slice(0, 8)}`;
}

// Registration captures informed consent in the same transaction as the user
// record — an account never exists without a consent record. Members are live
// immediately; a THERAPIST signup also creates a linked therapist profile that
// stays unlisted (active=false) until an admin reviews it, so unvetted
// profiles never appear in care matching. Both are logged in right away.
authRouter.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { email, password, name, consent, accountType, gender } = req.body as z.infer<
      typeof registerSchema
    >;

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing) throw Conflict('An account with this email already exists');

    const passwordHash = await bcrypt.hash(password, 12);
    const role = accountType === 'THERAPIST' ? 'THERAPIST' : 'MEMBER';

    const user = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({ email, passwordHash, name, role, active: true })
        .returning();
      await tx.insert(consentRecords).values({
        userId: created!.id,
        documentType: consent.documentType,
        version: consent.version,
        ipAddress: req.ip?.slice(0, 45) ?? null,
        userAgent: req.headers['user-agent']?.slice(0, 500) ?? null,
      });
      if (accountType === 'THERAPIST') {
        await tx.insert(therapists).values({
          slug: therapistSlug(name),
          userId: created!.id,
          name,
          // Validation guarantees gender is present for THERAPIST signups.
          gender: gender!,
          // Hidden from browse/matching until an admin approves the profile.
          active: false,
          acceptingNewClients: false,
        });
      }
      return created!;
    });

    const accessToken = signAccessToken(user);
    const raw = await issueRefreshToken({ userId: user.id, familyId: randomUUID(), req });
    setRefreshCookie(res, raw);

    res.status(201).json({ ok: true, data: { accessToken, user: publicUser(user) } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !user.active) throw Unauthorized('Invalid credentials');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw Unauthorized('Invalid credentials');

    const accessToken = signAccessToken(user);
    const raw = await issueRefreshToken({ userId: user.id, familyId: randomUUID(), req });
    setRefreshCookie(res, raw);

    res.json({ ok: true, data: { accessToken, user: publicUser(user) } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (typeof raw !== 'string' || raw.length === 0) throw Unauthorized('No refresh token');

    const tokenHash = hashToken(raw);
    const [row] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);

    if (!row) {
      clearRefreshCookie(res);
      throw Unauthorized('Invalid refresh token');
    }

    // REUSE DETECTION: an already-revoked token being presented again means
    // someone is using a stolen/old token. Revoke the whole family.
    if (row.revokedAt) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.familyId, row.familyId), isNull(refreshTokens.revokedAt)));
      clearRefreshCookie(res);
      throw Unauthorized('Refresh token reuse detected; session revoked');
    }

    if (row.expiresAt.getTime() < Date.now()) {
      clearRefreshCookie(res);
      throw Unauthorized('Refresh token expired');
    }

    const [user] = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
    if (!user || !user.active) {
      clearRefreshCookie(res);
      throw Unauthorized('User inactive');
    }

    // Rotate: issue new token in the same family, mark old as revoked.
    const newRaw = generateRawToken();
    const newHash = hashToken(newRaw);
    const newExpiresAt = new Date(Date.now() + refreshTtlMs());

    await db.transaction(async (tx) => {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date(), replacedByHash: newHash })
        .where(eq(refreshTokens.id, row.id));
      await tx.insert(refreshTokens).values({
        userId: user.id,
        familyId: row.familyId,
        tokenHash: newHash,
        expiresAt: newExpiresAt,
        userAgent: req.headers['user-agent']?.slice(0, 500) ?? null,
        ipAddress: req.ip?.slice(0, 45) ?? null,
      });
    });

    setRefreshCookie(res, newRaw);
    const accessToken = signAccessToken(user);
    res.json({ ok: true, data: { accessToken, user: publicUser(user) } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (typeof raw === 'string' && raw.length > 0) {
      const tokenHash = hashToken(raw);
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
    }
    clearRefreshCookie(res);
    res.json({ ok: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [user] = await db
      .select({ id: users.id, email: users.email, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, req.user!.sub))
      .limit(1);
    if (!user) throw Unauthorized();
    res.json({ ok: true, data: user });
  } catch (err) {
    next(err);
  }
});
