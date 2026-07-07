import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { SessionDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { formatDateTime, googleCalendarUrl, icsDataUrl } from '../lib/datetime';

const DAY_MS = 24 * 60 * 60 * 1000;

export function SessionsPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [list, setList] = useState<SessionDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await authFetch<{ sessions: SessionDTO[] }>('/api/sessions');
      setList(data.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sessions');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/register');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  async function cancel(id: string) {
    setBusy(true);
    setError(null);
    try {
      await authFetch(`/api/sessions/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason || undefined }),
      });
      setCancelingId(null);
      setReason('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel');
    } finally {
      setBusy(false);
    }
  }

  if (status !== 'authenticated' || list === null) {
    return <p className="text-muted-foreground">Loading your sessions…</p>;
  }

  const now = Date.now();
  const upcoming = list.filter(
    (s) => s.status === 'BOOKED' && new Date(s.startsAt).getTime() > now,
  );
  const past = list.filter((s) => !(s.status === 'BOOKED' && new Date(s.startsAt).getTime() > now));

  return (
    <>
      <Helmet>
        <title>My sessions · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">My sessions</h1>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      <h2 className="text-muted-foreground mt-8 text-sm font-semibold tracking-wide uppercase">
        Upcoming
      </h2>
      {upcoming.length === 0 ? (
        <p className="text-muted-foreground mt-3 text-sm">
          No upcoming sessions.{' '}
          <Link to="/therapists" className="text-primary-700 dark:text-primary-400 underline">
            Find a therapist
          </Link>{' '}
          to book one.
        </p>
      ) : (
        <ul className="mt-3 space-y-4">
          {upcoming.map((s) => {
            const soon = new Date(s.startsAt).getTime() - now < DAY_MS;
            const canceling = cancelingId === s.id;
            const cal = {
              title: `Therapy session with ${s.therapist.name}`,
              startIso: s.startsAt,
              durationMin: s.durationMin,
              details: 'Booked via izone.',
            };
            return (
              <li key={s.id} className="border-border bg-surface rounded-2xl border p-5">
                <div className="flex gap-4">
                  <Avatar
                    name={s.therapist.name}
                    photoUrl={s.therapist.photoUrl}
                    className="h-12 w-12"
                  />
                  <div className="flex-1">
                    <Link
                      to={`/therapists/${s.therapist.slug}`}
                      className="font-semibold hover:underline"
                    >
                      {s.therapist.name}
                    </Link>
                    <p className="text-foreground text-sm">
                      {formatDateTime(s.startsAt, s.timezone)}
                    </p>
                    <p className="text-primary-700 dark:text-primary-400 mt-0.5 text-xs font-medium">
                      {s.format === 'ONLINE'
                        ? 'Online session'
                        : `In person${s.therapist.city ? ` · ${s.therapist.city}` : ''}`}
                    </p>
                    {s.reminders.filter((r) => r.status === 'SCHEDULED').length > 0 && (
                      <p className="text-muted-foreground mt-1 text-xs">
                        Reminders:{' '}
                        {s.reminders
                          .filter((r) => r.status === 'SCHEDULED')
                          .map((r) => r.channel.toLowerCase())
                          .join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                {soon && (
                  <p className="mt-3 rounded-md bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    This session is within 24 hours — changes may be subject to a late-cancellation
                    policy.
                  </p>
                )}

                {canceling ? (
                  <div className="border-border mt-4 rounded-lg border p-3">
                    <label htmlFor={`reason-${s.id}`} className="text-sm font-medium">
                      Cancel this session? (reason optional)
                    </label>
                    <input
                      id={`reason-${s.id}`}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="border-border-strong bg-surface mt-1 w-full rounded-md border px-3 py-2 text-sm"
                    />
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => cancel(s.id)}
                        disabled={busy}
                        className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                      >
                        {busy ? 'Cancelling…' : 'Confirm cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCancelingId(null);
                          setReason('');
                        }}
                        className="text-muted-foreground rounded-full px-4 py-2 text-sm font-medium"
                      >
                        Keep session
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      to={`/therapists/${s.therapist.slug}/book?reschedule=${s.id}`}
                      className="border-border-strong hover:bg-muted rounded-full border px-4 py-2 text-sm font-medium transition"
                    >
                      Reschedule
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCancelingId(s.id)}
                      className="border-border-strong rounded-full border px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      Cancel
                    </button>
                    <a
                      href={googleCalendarUrl(cal)}
                      target="_blank"
                      rel="noreferrer"
                      className="border-border-strong hover:bg-muted rounded-full border px-4 py-2 text-sm font-medium transition"
                    >
                      Google Calendar
                    </a>
                    <a
                      href={icsDataUrl(cal)}
                      download="izone-session.ics"
                      className="border-border-strong hover:bg-muted rounded-full border px-4 py-2 text-sm font-medium transition"
                    >
                      .ics
                    </a>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {past.length > 0 && (
        <>
          <h2 className="text-muted-foreground mt-10 text-sm font-semibold tracking-wide uppercase">
            Past & cancelled
          </h2>
          <ul className="mt-3 space-y-3">
            {past.map((s) => (
              <li
                key={s.id}
                className="border-border flex items-center justify-between rounded-xl border p-4 text-sm"
              >
                <div>
                  <span className="font-medium">{s.therapist.name}</span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {formatDateTime(s.startsAt, s.timezone)}
                  </span>
                </div>
                <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-0.5 text-xs font-medium">
                  {s.status.toLowerCase().replace(/_/g, ' ')}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
