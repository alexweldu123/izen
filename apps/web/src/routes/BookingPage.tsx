import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import type { AvailabilityDayDTO, SessionDTO, SlotDTO, TherapistDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { TherapistMap } from '../components/TherapistMap';
import {
  browserTimeZone,
  formatDateTime,
  formatDayHeading,
  formatTime,
  googleCalendarUrl,
  icsDataUrl,
} from '../lib/datetime';

interface AvailabilityPayload {
  therapist: TherapistDTO;
  timezone: string;
  days: AvailabilityDayDTO[];
}

interface YearMonth {
  y: number;
  m: number; // 0-indexed
}

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthOf = (key: string): YearMonth => {
  const [y, m] = key.split('-').map(Number);
  return { y: y!, m: (m ?? 1) - 1 };
};
const monthIndex = (mm: YearMonth) => mm.y * 12 + mm.m;
const addMonth = (mm: YearMonth, delta: number): YearMonth => {
  const d = new Date(mm.y, mm.m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
};

export function BookingPage() {
  const { slug } = useParams();
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rescheduleId = params.get('reschedule');

  const tz = browserTimeZone();
  const [data, setData] = useState<AvailabilityPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SlotDTO | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [viewMonth, setViewMonth] = useState<YearMonth | null>(null);
  const [format, setFormat] = useState<'ONLINE' | 'IN_PERSON'>('ONLINE');
  const [prepNote, setPrepNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState<SessionDTO | null>(null);

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/therapists/${slug}/availability?tz=${encodeURIComponent(tz)}&days=14`,
        { headers: { accept: 'application/json' } },
      );
      const json = await res.json();
      if (!json?.ok) throw new Error(json?.error?.message ?? 'Could not load availability');
      const payload = json.data as AvailabilityPayload;
      setData(payload);
      // Default the format to the therapist's first offered option.
      const offered = payload.therapist.sessionFormats ?? ['ONLINE'];
      setFormat(offered[0] ?? 'ONLINE');
      // Default to the first day with availability.
      const first = payload.days[0]?.date ?? null;
      setSelectedDate(first);
      setViewMonth(first ? monthOf(first) : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load availability');
    } finally {
      setLoading(false);
    }
  }, [slug, tz]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void loadAvailability();
  }, [status, navigate, loadAvailability]);

  async function confirm() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      if (rescheduleId) {
        await authFetch<SessionDTO>(`/api/sessions/${rescheduleId}/reschedule`, {
          method: 'POST',
          body: JSON.stringify({ slotId: selected.id }),
        });
        navigate('/sessions');
        return;
      }
      const session = await authFetch<SessionDTO>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          slotId: selected.id,
          timezone: tz,
          format,
          prepNote: prepNote || undefined,
        }),
      });
      setBooked(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete booking');
      // The slot may have been taken — refresh availability.
      void loadAvailability();
      setSelected(null);
    } finally {
      setBusy(false);
    }
  }

  if (status !== 'authenticated' || loading) {
    return <p className="text-neutral-500">Loading availability…</p>;
  }

  if (booked) return <BookedConfirmation session={booked} tz={tz} />;

  const therapist = data?.therapist;

  return (
    <div className="max-w-3xl">
      <Helmet>
        <title>{rescheduleId ? 'Reschedule' : 'Book a session'} · izone</title>
      </Helmet>

      {therapist && (
        <header className="flex items-center gap-4">
          <Avatar name={therapist.name} photoUrl={therapist.photoUrl} />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {rescheduleId ? 'Reschedule with' : 'Book a session with'} {therapist.name}
            </h1>
            <p className="text-sm text-neutral-500">Times shown in your time zone ({tz})</p>
          </div>
        </header>
      )}

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {!data || data.days.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700">
          No open times in the next two weeks. Please check back soon.
        </p>
      ) : (
        (() => {
          const byDate = new Map(data.days.map((d) => [d.date, d.slots]));
          const dates = [...byDate.keys()].sort();
          const first = monthOf(dates[0]!);
          const last = monthOf(dates.at(-1)!);
          const vm = viewMonth ?? first;
          const slots = selectedDate ? (byDate.get(selectedDate) ?? []) : [];

          return (
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <Calendar
                view={vm}
                availableDates={new Set(byDate.keys())}
                selectedDate={selectedDate}
                onSelect={(date) => {
                  setSelectedDate(date);
                  setSelected(null);
                }}
                canPrev={monthIndex(vm) > monthIndex(first)}
                canNext={monthIndex(vm) < monthIndex(last)}
                onPrev={() => setViewMonth(addMonth(vm, -1))}
                onNext={() => setViewMonth(addMonth(vm, 1))}
              />

              <div>
                <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                  {selectedDate ? formatDayHeading(selectedDate) : 'Pick a date'}
                </h2>
                {selectedDate && slots.length === 0 ? (
                  <p className="mt-3 text-sm text-neutral-500">No open times on this day.</p>
                ) : (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {slots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelected(slot)}
                        className={`rounded-lg border px-2 py-2 text-sm font-medium transition ${
                          selected?.id === slot.id
                            ? 'border-primary-600 bg-primary-600 text-white'
                            : 'hover:border-primary-400 border-neutral-300 dark:border-neutral-700'
                        }`}
                      >
                        {formatTime(slot.startsAt, tz)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()
      )}

      {selected && (
        <div className="border-primary-200 dark:border-primary-900/50 sticky bottom-4 mt-8 rounded-2xl border bg-white p-5 shadow-lg dark:bg-neutral-900">
          <p className="font-semibold">{formatDateTime(selected.startsAt, tz)}</p>
          <p className="text-sm text-neutral-500">{selected.durationMin}-minute session</p>
          {!rescheduleId && data && data.therapist.sessionFormats.length > 0 && (
            <div className="mt-3">
              <span className="text-sm font-medium">Session format</span>
              <div className="mt-1 flex flex-wrap gap-2">
                {data.therapist.sessionFormats.map((f) => (
                  <label
                    key={f}
                    className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${
                      format === f
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <input
                      type="radio"
                      name="bookFormat"
                      className="sr-only"
                      checked={format === f}
                      onChange={() => setFormat(f)}
                    />
                    {f === 'ONLINE' ? 'Online' : 'In person'}
                  </label>
                ))}
              </div>
              {format === 'IN_PERSON' && data.therapist.city && (
                <>
                  <p className="mt-1 text-xs text-neutral-500">
                    In person in {data.therapist.city}
                    {data.therapist.region ? `, ${data.therapist.region}` : ''}
                  </p>
                  <TherapistMap
                    city={data.therapist.city}
                    region={data.therapist.region}
                    country={data.therapist.country}
                    name={data.therapist.name}
                    heightClass="h-40"
                  />
                </>
              )}
            </div>
          )}
          {!rescheduleId && (
            <div className="mt-3">
              <label htmlFor="prep" className="text-sm font-medium">
                Anything you'd like to focus on? (optional)
              </label>
              <textarea
                id="prep"
                rows={2}
                value={prepNote}
                onChange={(e) => setPrepNote(e.target.value)}
                className="focus:border-primary-500 focus:ring-primary-500 mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
              />
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={confirm}
              disabled={busy}
              className="bg-primary-700 hover:bg-primary-800 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {busy ? 'Confirming…' : rescheduleId ? 'Confirm new time' : 'Confirm booking'}
            </button>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rounded-full px-4 py-2.5 text-sm font-medium text-neutral-600 dark:text-neutral-300"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={dir === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
    </svg>
  );
}

function Calendar({
  view,
  availableDates,
  selectedDate,
  onSelect,
  canPrev,
  canNext,
  onPrev,
  onNext,
}: {
  view: YearMonth;
  availableDates: Set<string>;
  selectedDate: string | null;
  onSelect: (date: string) => void;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { y, m } = view;
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(y, m, 1),
  );
  const firstWeekday = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          aria-label="Previous month"
          className="rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 disabled:opacity-30 dark:hover:bg-neutral-800"
        >
          <Chevron dir="left" />
        </button>
        <span className="text-sm font-semibold">{monthLabel}</span>
        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          aria-label="Next month"
          className="rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 disabled:opacity-30 dark:hover:bg-neutral-800"
        >
          <Chevron dir="right" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-neutral-400">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d === null) return <div key={`blank-${i}`} />;
          const key = dayKey(y, m, d);
          const available = availableDates.has(key);
          const isSelected = key === selectedDate;
          return (
            <button
              key={key}
              type="button"
              disabled={!available}
              onClick={() => onSelect(key)}
              className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition ${
                isSelected
                  ? 'bg-primary-600 font-semibold text-white'
                  : available
                    ? 'hover:bg-primary-50 dark:hover:bg-primary-950/40 font-medium text-neutral-800 dark:text-neutral-100'
                    : 'text-neutral-300 dark:text-neutral-700'
              }`}
            >
              {d}
              {available && !isSelected && (
                <span className="bg-primary-500 absolute bottom-1 h-1 w-1 rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BookedConfirmation({ session, tz }: { session: SessionDTO; tz: string }) {
  const calEvent = {
    title: `Therapy session with ${session.therapist.name}`,
    startIso: session.startsAt,
    durationMin: session.durationMin,
    details: 'Booked via izone.',
  };
  return (
    <div className="mx-auto max-w-2xl text-center">
      <Helmet>
        <title>Session booked · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">You're booked</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Your session with <span className="font-semibold">{session.therapist.name}</span> is
        confirmed for
      </p>
      <p className="text-primary-700 dark:text-primary-400 mt-1 text-lg font-semibold">
        {formatDateTime(session.startsAt, tz)}
      </p>

      <p className="bg-primary-50 dark:bg-primary-950/30 mx-auto mt-4 max-w-md rounded-lg p-4 text-sm text-neutral-700 dark:text-neutral-300">
        {session.prepPrompt}
      </p>

      {session.reminders.length > 0 && (
        <p className="mt-4 text-sm text-neutral-500">
          We'll remind you {session.reminders.map((r) => r.channel.toLowerCase()).join(' and ')}{' '}
          before your session.
        </p>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <a
          href={googleCalendarUrl(calEvent)}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Add to Google Calendar
        </a>
        <a
          href={icsDataUrl(calEvent)}
          download="izone-session.ics"
          className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Download .ics
        </a>
        <Link
          to="/sessions"
          className="bg-primary-700 hover:bg-primary-800 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition"
        >
          My sessions
        </Link>
      </div>
    </div>
  );
}
