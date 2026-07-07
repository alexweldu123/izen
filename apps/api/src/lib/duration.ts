const unitMs: Record<string, number> = {
  ms: 1,
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

/**
 * Parse a short duration string (e.g. "15m", "7d", "500ms") into milliseconds.
 * Used to convert env values like JWT_REFRESH_TTL into Date arithmetic / cookie maxAge.
 */
export function parseDurationMs(s: string): number {
  const match = /^(\d+)(ms|s|m|h|d|w)$/.exec(s.trim());
  if (!match) throw new Error(`Invalid duration: ${s}`);
  const n = parseInt(match[1]!, 10);
  const unit = match[2]!;
  return n * (unitMs[unit] ?? 0);
}
