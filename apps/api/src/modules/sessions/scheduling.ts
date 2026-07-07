import type { ReminderChannel } from '@izone/shared';

// ─────────────────────────────────────────────────────────────────────────────
// Pure scheduling helpers. No DB, no Express — so they're deterministic and
// unit-testable. All instants are UTC `Date`s; time-zone handling is confined to
// formatting via Intl (the DB stores UTC).
// ─────────────────────────────────────────────────────────────────────────────

export const SESSION_DURATION_MIN = 50;

/** Changes (cancel/reschedule) inside this window of the appointment are "late". */
export const LATE_CHANGE_THRESHOLD_HOURS = 24;

export const PREP_PROMPT =
  'Before your session, take a moment to note one thing you’d like to focus on — there’s no wrong answer.';

const MINUTE_MS = 60_000;

interface ReminderOffset {
  channel: ReminderChannel;
  minutesBefore: number;
}

// Two reminders: a day ahead (email) and an hour ahead (push).
const REMINDER_OFFSETS: ReminderOffset[] = [
  { channel: 'EMAIL', minutesBefore: 24 * 60 },
  { channel: 'PUSH', minutesBefore: 60 },
];

export interface ReminderPlan {
  channel: ReminderChannel;
  sendAt: Date;
}

/**
 * The reminders to schedule for a session starting at `startsAt`. Reminders
 * whose send time has already passed (e.g. booking less than an hour out) are
 * dropped — we never schedule a reminder in the past.
 */
export function planReminders(startsAt: Date, now: Date): ReminderPlan[] {
  return REMINDER_OFFSETS.map((o) => ({
    channel: o.channel,
    sendAt: new Date(startsAt.getTime() - o.minutesBefore * MINUTE_MS),
  })).filter((r) => r.sendAt.getTime() > now.getTime());
}

/** True when a change is happening within the policy window before the session. */
export function isLateChange(
  now: Date,
  startsAt: Date,
  thresholdHours: number = LATE_CHANGE_THRESHOLD_HOURS,
): boolean {
  return startsAt.getTime() - now.getTime() < thresholdHours * 60 * MINUTE_MS;
}

/** The offset (ms) of `timeZone` from UTC at the given instant (local − UTC). */
export function tzOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const m: Record<string, number> = {};
  for (const p of parts) if (p.type !== 'literal') m[p.type] = Number(p.value);
  const asUtc = Date.UTC(m.year!, m.month! - 1, m.day!, m.hour!, m.minute!, m.second!);
  return asUtc - instant.getTime();
}

/**
 * Convert a wall-clock date+time in a time zone to the corresponding UTC instant.
 * e.g. ("2026-06-16", "09:00", "America/New_York") → 13:00 or 14:00 UTC depending
 * on DST. Accurate except at the rare DST-gap minute.
 */
export function wallTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const guessUtc = Date.UTC(y!, mo! - 1, d!, h!, mi!, 0);
  const offset = tzOffsetMs(new Date(guessUtc), timeZone);
  return new Date(guessUtc - offset);
}

/** YYYY-MM-DD for an instant, in the given IANA time zone. */
export function localDayKey(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Group time-ordered items by their local calendar day in `timeZone`. Returns
 * days in ascending order; items keep their incoming order within each day.
 */
export function groupByLocalDay<T extends { startsAt: Date }>(
  items: T[],
  timeZone: string,
): { date: string; items: T[] }[] {
  const byDay = new Map<string, T[]>();
  for (const it of items) {
    const key = localDayKey(it.startsAt, timeZone);
    const bucket = byDay.get(key);
    if (bucket) bucket.push(it);
    else byDay.set(key, [it]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, group]) => ({ date, items: group }));
}
