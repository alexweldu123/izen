import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams } from 'react-router';
import type { ClientDetailDTO, SeverityBand } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { browserTimeZone, formatDateTime } from '../lib/datetime';

function bandLabel(b: SeverityBand | null): string {
  if (!b) return 'Not taken';
  return b
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function ClientDetailPage() {
  const { memberId } = useParams();
  const { status, user, authFetch } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<ClientDetailDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await authFetch<ClientDetailDTO>(`/api/therapist/clients/${memberId}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load client');
    }
  }, [authFetch, memberId]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  if (status !== 'authenticated') return <p className="text-neutral-500">Loading…</p>;
  if (user?.role !== 'THERAPIST')
    return <p className="text-neutral-500">This area is for therapists.</p>;
  if (error)
    return (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    );
  if (!data) return <p className="text-neutral-500">Loading client…</p>;

  return (
    <div className="max-w-3xl">
      <Helmet>
        <title>{data.member.name} · Clients · izone</title>
      </Helmet>
      <Link
        to="/clients"
        className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
      >
        ← Clients
      </Link>

      <header className="mt-3 flex items-center gap-4">
        <Avatar name={data.member.name} className="h-14 w-14" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{data.member.name}</h1>
          <Link
            to="/messages"
            className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
          >
            Open messages
          </Link>
        </div>
      </header>

      {/* Screening */}
      <Section title="Latest screening">
        <div className="flex flex-wrap gap-3">
          <BandCard label="Anxiety (GAD-7)" band={data.latestBands.gad7} />
          <BandCard label="Depression (PHQ-9)" band={data.latestBands.phq9} />
        </div>
      </Section>

      {/* Schedule a session */}
      <Section title="Schedule a session">
        <ScheduleSessionForm memberId={memberId!} onScheduled={load} />
      </Section>

      {/* Sessions */}
      <Section title="Sessions">
        {data.sessions.length === 0 ? (
          <p className="text-sm text-neutral-500">No sessions yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.sessions.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-800"
              >
                <span>{formatDateTime(s.startsAt)}</span>
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                  {s.status.toLowerCase().replace(/_/g, ' ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Assignments */}
      <Section title="Assigned work">
        {data.assignments.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nothing assigned yet. You can assign work from the message thread.
          </p>
        ) : (
          <ul className="space-y-2">
            {data.assignments.map((a) => (
              <li
                key={a.id}
                className="rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {a.kind === 'EXERCISE' ? a.exercise?.title : a.prompt}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      a.status === 'COMPLETED'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                    }`}
                  >
                    {a.status === 'COMPLETED' ? 'Completed' : 'To do'}
                  </span>
                </div>
                {a.note && <p className="mt-1 text-neutral-500">“{a.note}”</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Shared journals */}
      <Section title="Shared journal entries">
        {data.sharedJournals.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nothing shared. Journal entries are private unless the member shares them.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.sharedJournals.map((j) => (
              <li
                key={j.id}
                className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800"
              >
                <p className="text-xs text-neutral-500">{formatDateTime(j.createdAt)}</p>
                {j.prompt && (
                  <p className="text-primary-700 dark:text-primary-400 mt-1 text-sm italic">
                    {j.prompt}
                  </p>
                )}
                <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-800 dark:text-neutral-200">
                  {j.body}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function ScheduleSessionForm({
  memberId,
  onScheduled,
}: {
  memberId: string;
  onScheduled: () => Promise<void> | void;
}) {
  const { authFetch } = useAuth();
  const tz = browserTimeZone();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [format, setFormat] = useState<'ONLINE' | 'IN_PERSON'>('ONLINE');
  const [durationMin, setDurationMin] = useState(50);
  const [prepNote, setPrepNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    if (!date || !time) return;
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await authFetch('/api/therapist/sessions', {
        method: 'POST',
        body: JSON.stringify({
          memberId,
          date,
          time,
          timezone: tz,
          format,
          durationMin,
          prepNote: prepNote.trim() || undefined,
        }),
      });
      setDate('');
      setTime('');
      setPrepNote('');
      setDone(true);
      await onScheduled();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule the session');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
      <p className="text-sm text-neutral-500">
        Set the next appointment for this member. It becomes their next session right away. Times
        are in your time zone ({tz}).
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-neutral-500">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </label>
        <label className="text-sm">
          <span className="text-neutral-500">Time</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </label>
        <label className="text-sm">
          <span className="text-neutral-500">Format</span>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as 'ONLINE' | 'IN_PERSON')}
            className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          >
            <option value="ONLINE">Online</option>
            <option value="IN_PERSON">In person</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="text-neutral-500">Duration (min)</span>
          <input
            type="number"
            min={15}
            max={180}
            step={5}
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value))}
            className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </label>
      </div>
      <textarea
        value={prepNote}
        onChange={(e) => setPrepNote(e.target.value)}
        rows={2}
        placeholder="Prep note for the member (optional)"
        className="focus:border-primary-500 focus:ring-primary-500 mt-3 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {done && !error && (
        <p className="mt-2 text-sm text-green-700 dark:text-green-400">Session scheduled.</p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={busy || !date || !time}
        className="bg-primary-700 hover:bg-primary-800 mt-3 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
      >
        {busy ? 'Scheduling…' : 'Schedule session'}
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function BandCard({ label, band }: { label: string; band: SeverityBand | null }) {
  return (
    <div className="rounded-xl border border-neutral-200 px-4 py-3 dark:border-neutral-800">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="text-primary-700 dark:text-primary-400 mt-0.5 font-semibold">
        {bandLabel(band)}
      </p>
    </div>
  );
}
