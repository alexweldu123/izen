import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router';
import type { AvailabilitySlotDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { browserTimeZone, formatDayHeading, formatTime } from '../lib/datetime';

// Hourly options a therapist can offer (their local time).
const TIME_OPTIONS = Array.from({ length: 13 }, (_, i) => `${String(8 + i).padStart(2, '0')}:00`);

// "08:00" → "8:00 AM"
function label12(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const ap = h! < 12 ? 'AM' : 'PM';
  const hh = ((h! + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, '0')} ${ap}`;
}

function todayKey(tz: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function dayKeyOf(iso: string, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export function AvailabilityPage() {
  const { status, user, authFetch } = useAuth();
  const navigate = useNavigate();
  const tz = browserTimeZone();

  const [slots, setSlots] = useState<AvailabilitySlotDTO[] | null>(null);
  const [date, setDate] = useState(() => todayKey(tz));
  const [times, setTimes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ slots: AvailabilitySlotDTO[] }>('/api/therapist/availability');
      setSlots(data.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load availability');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  const grouped = useMemo(() => {
    const byDay = new Map<string, AvailabilitySlotDTO[]>();
    for (const s of slots ?? []) {
      const key = dayKeyOf(s.startsAt, tz);
      (byDay.get(key) ?? byDay.set(key, []).get(key)!).push(s);
    }
    return [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  }, [slots, tz]);

  async function addSlots() {
    if (times.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { created } = await authFetch<{ created: number }>('/api/therapist/availability', {
        method: 'POST',
        body: JSON.stringify({ date, times, timezone: tz, durationMin: 50 }),
      });
      setTimes([]);
      setNotice(
        created > 0
          ? `Added ${created} slot${created === 1 ? '' : 's'}.`
          : 'No new slots added (already existed or in the past).',
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add slots');
    } finally {
      setBusy(false);
    }
  }

  async function removeSlot(id: string) {
    setError(null);
    try {
      await authFetch(`/api/therapist/availability/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove slot');
    }
  }

  if (status !== 'authenticated' || slots === null)
    return <p className="text-neutral-500">Loading…</p>;
  if (user?.role !== 'THERAPIST')
    return <p className="text-neutral-500">This area is for therapists.</p>;

  return (
    <div className="max-w-3xl">
      <Helmet>
        <title>Availability · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Availability</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Add the times you’re open. Members see these when booking. Times are in your time zone ({tz}
        ).
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {/* Add form */}
      <div className="mt-6 rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="date" className="block text-sm font-medium">
              Date
            </label>
            <input
              id="date"
              type="date"
              value={date}
              min={todayKey(tz)}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
        </div>
        <p className="mt-4 text-sm font-medium">Times</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {TIME_OPTIONS.map((t) => {
            const on = times.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTimes((p) => (on ? p.filter((x) => x !== t) : [...p, t]))}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${
                  on
                    ? 'border-primary-500 bg-primary-50 text-primary-800 dark:bg-primary-950/40 dark:text-primary-200'
                    : 'hover:border-primary-300 border-neutral-200 dark:border-neutral-800'
                }`}
              >
                {label12(t)}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={addSlots}
            disabled={busy || times.length === 0}
            className="bg-primary-700 hover:bg-primary-800 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
          >
            {busy
              ? 'Adding…'
              : `Add ${times.length || ''} slot${times.length === 1 ? '' : 's'}`.trim()}
          </button>
          {notice && <span className="text-sm text-neutral-500">{notice}</span>}
        </div>
      </div>

      {/* Existing slots */}
      <h2 className="mt-8 text-sm font-semibold tracking-wide text-neutral-500 uppercase">
        Upcoming availability
      </h2>
      {grouped.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-500">No upcoming slots yet. Add some above.</p>
      ) : (
        <div className="mt-3 space-y-5">
          {grouped.map(([day, daySlots]) => (
            <section key={day}>
              <h3 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                {formatDayHeading(day)}
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {daySlots.map((s) => (
                  <span
                    key={s.id}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                      s.status === 'BOOKED'
                        ? 'border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
                        : 'border-green-200 bg-green-50 text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300'
                    }`}
                  >
                    {formatTime(s.startsAt, tz)}
                    {s.status === 'BOOKED' ? (
                      <span className="text-xs">· booked</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeSlot(s.id)}
                        aria-label={`Remove ${formatTime(s.startsAt, tz)}`}
                        title="Remove"
                        className="text-neutral-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
