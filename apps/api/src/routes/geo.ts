import { Router } from 'express';
import { ok } from '../lib/api-helpers.js';
import { logger } from '../lib/logger.js';

export const geoRouter = Router();

// Approximate, city-level IP geolocation. Uses geojs.io (free, HTTPS, no key,
// CORS-friendly) — a placeholder a production deployment would swap for a
// self-hosted DB (e.g. MaxMind GeoLite2) to avoid a third-party dependency.

function isPrivateIp(ip?: string): boolean {
  if (!ip) return true;
  const v = ip.replace(/^::ffff:/, '');
  return (
    v === '::1' ||
    v === '127.0.0.1' ||
    /^10\./.test(v) ||
    /^192\.168\./.test(v) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(v) ||
    v.startsWith('fc') ||
    v.startsWith('fd')
  );
}

// Resolve the caller's own approximate location. Only the request IP is looked
// up (not an arbitrary one), so this isn't an open geolocation proxy.
geoRouter.get('/ip', async (req, res) => {
  try {
    // For private/loopback IPs (local dev) look up the server's own public IP
    // instead — good enough to demo "current location".
    const url = isPrivateIp(req.ip)
      ? 'https://get.geojs.io/v1/ip/geo.json'
      : `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(req.ip!)}.json`;
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) {
      logger.warn({ status: r.status }, 'IP geolocation unsuccessful');
      res.json(ok({ location: null }));
      return;
    }
    const j = (await r.json()) as { city?: string; region?: string; country_code?: string };
    res.json(
      ok({
        location: {
          city: j.city || null,
          region: j.region || null,
          country: j.country_code || null,
        },
      }),
    );
  } catch (err) {
    logger.warn({ err }, 'IP geolocation failed');
    res.json(ok({ location: null }));
  }
});
