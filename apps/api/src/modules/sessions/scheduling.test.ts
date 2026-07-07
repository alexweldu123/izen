import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  groupByLocalDay,
  isLateChange,
  localDayKey,
  planReminders,
  wallTimeToUtc,
} from './scheduling.js';

const HOUR = 60 * 60 * 1000;

test('wallTimeToUtc converts a local wall time to the right UTC instant', () => {
  // New York is UTC-4 in summer (EDT): 09:00 local → 13:00 UTC.
  assert.equal(
    wallTimeToUtc('2026-06-16', '09:00', 'America/New_York').toISOString(),
    '2026-06-16T13:00:00.000Z',
  );
  // New York is UTC-5 in winter (EST): 09:00 local → 14:00 UTC.
  assert.equal(
    wallTimeToUtc('2026-01-16', '09:00', 'America/New_York').toISOString(),
    '2026-01-16T14:00:00.000Z',
  );
  // UTC is identity.
  assert.equal(
    wallTimeToUtc('2026-06-16', '09:00', 'UTC').toISOString(),
    '2026-06-16T09:00:00.000Z',
  );
});

test('wallTimeToUtc round-trips back to the same local day + time', () => {
  const utc = wallTimeToUtc('2026-06-16', '09:00', 'America/New_York');
  assert.equal(localDayKey(utc, 'America/New_York'), '2026-06-16');
  const hhmm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/New_York',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(utc);
  assert.equal(hhmm, '09:00');
});

test('planReminders schedules 24h-before (email) and 1h-before (push)', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  const startsAt = new Date('2026-06-10T15:00:00Z');
  const plans = planReminders(startsAt, now);
  assert.equal(plans.length, 2);
  assert.equal(plans[0]!.channel, 'EMAIL');
  assert.equal(plans[0]!.sendAt.toISOString(), '2026-06-09T15:00:00.000Z');
  assert.equal(plans[1]!.channel, 'PUSH');
  assert.equal(plans[1]!.sendAt.toISOString(), '2026-06-10T14:00:00.000Z');
});

test('planReminders drops reminders whose send time is already past', () => {
  const startsAt = new Date('2026-06-10T15:00:00Z');
  // 90 minutes before the session: the 24h email is in the past, the 1h push isn't.
  const now = new Date('2026-06-10T13:30:00Z');
  const plans = planReminders(startsAt, now);
  assert.equal(plans.length, 1);
  assert.equal(plans[0]!.channel, 'PUSH');

  // 30 minutes out: both reminders are in the past → none scheduled.
  assert.equal(planReminders(startsAt, new Date('2026-06-10T14:30:00Z')).length, 0);
});

test('isLateChange splits on the 24h boundary', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  assert.equal(isLateChange(now, new Date(now.getTime() + 25 * HOUR)), false);
  assert.equal(isLateChange(now, new Date(now.getTime() + 23 * HOUR)), true);
  // Exactly 24h is not "late".
  assert.equal(isLateChange(now, new Date(now.getTime() + 24 * HOUR)), false);
});

test('localDayKey resolves the correct calendar day per time zone', () => {
  const instant = new Date('2026-01-01T02:00:00Z'); // 02:00 UTC
  assert.equal(localDayKey(instant, 'UTC'), '2026-01-01');
  assert.equal(localDayKey(instant, 'America/New_York'), '2025-12-31'); // UTC-5 → prev day
  assert.equal(localDayKey(instant, 'Asia/Tokyo'), '2026-01-01'); // UTC+9
});

test('localDayKey honours daylight-saving offsets', () => {
  // Summer: New York is UTC-4 (EDT), so 02:00 UTC is still the previous day.
  const summer = new Date('2026-07-01T02:00:00Z');
  assert.equal(localDayKey(summer, 'America/New_York'), '2026-06-30');
  // 05:00 UTC in summer is already the same day in New York (01:00 EDT).
  assert.equal(localDayKey(new Date('2026-07-01T05:00:00Z'), 'America/New_York'), '2026-07-01');
});

test('groupByLocalDay buckets and orders by local day', () => {
  const slots = [
    { startsAt: new Date('2026-06-10T15:00:00Z') }, // NY: Jun 10
    { startsAt: new Date('2026-06-10T23:00:00Z') }, // NY: Jun 10 (19:00 EDT)
    { startsAt: new Date('2026-06-11T03:00:00Z') }, // NY: Jun 10 (23:00 EDT)
    { startsAt: new Date('2026-06-11T15:00:00Z') }, // NY: Jun 11
  ];
  const grouped = groupByLocalDay(slots, 'America/New_York');
  assert.deepEqual(
    grouped.map((g) => [g.date, g.items.length]),
    [
      ['2026-06-10', 3],
      ['2026-06-11', 1],
    ],
  );
});
