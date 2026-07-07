import rateLimit, { type Options } from 'express-rate-limit';
import { isProd } from './env.js';

// Project-wide rate-limit wrapper. Centralizes two skip rules so individual
// limiter call sites can't drift apart:
//
//   1. Non-production — local dev should never get stuck at 429 while
//      iterating on forms, auth, or admin tools. Per-route limiters
//      (auth 5/15min, etc.) would otherwise block testing.
//   2. Loopback traffic in production — SSR loaders fetch /api/* from inside
//      this same process, so those requests would unfairly burn the per-IP
//      budget meant to defend against external abuse.
//
// Caller-supplied `skip` is still honored on top of the universal rules.
export function makeRateLimit(opts: Partial<Options>) {
  const callerSkip = opts.skip;
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    ...opts,
    skip: (req, res) => {
      if (!isProd) return true;
      const ip = req.ip ?? '';
      if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return true;
      return callerSkip ? callerSkip(req, res) : false;
    },
  });
}
