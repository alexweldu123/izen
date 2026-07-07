import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { SelectionDTO, SessionDTO, TherapistSessionDTO } from '@izone/shared';
import { useAuth, type AuthUser } from '../lib/auth';
import { formatDateTime } from '../lib/datetime';

// Shown at `/` for authenticated users in place of the marketing landing.
export function Dashboard({ user }: { user: AuthUser }) {
  const greeting = `Welcome back, ${user.name.split(' ')[0]}`;
  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">{greeting}</h1>
      {user.role === 'THERAPIST' ? (
        <TherapistDashboard />
      ) : user.role === 'MEMBER' ? (
        <MemberDashboard />
      ) : (
        <StaffDashboard />
      )}
    </div>
  );
}

interface CardDef {
  to: string;
  title: string;
  body: string;
}

function CardGrid({ cards }: { cards: CardDef[] }) {
  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <Link
          key={c.to}
          to={c.to}
          className="border-border bg-surface shadow-elevated hover:border-action hover:shadow-elevated-lg rounded-2xl border p-6 transition duration-200 hover:-translate-y-0.5"
        >
          <h3 className="font-semibold">{c.title}</h3>
          <p className="text-muted-foreground mt-1 text-sm">{c.body}</p>
        </Link>
      ))}
    </div>
  );
}

// ─── Member ──────────────────────────────────────────────────────────────

function MemberDashboard() {
  const { authFetch } = useAuth();
  const [nextSession, setNextSession] = useState<SessionDTO | null>(null);
  const [selection, setSelection] = useState<SelectionDTO | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, sel] = await Promise.all([
        authFetch<{ sessions: SessionDTO[] }>('/api/sessions'),
        authFetch<{ selection: SelectionDTO | null }>('/api/matching/selection'),
      ]);
      const now = Date.now();
      const upcoming = s.sessions
        .filter((x) => x.status === 'BOOKED' && new Date(x.startsAt).getTime() > now)
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
      setNextSession(upcoming[0] ?? null);
      setSelection(sel.selection);
    } catch {
      // Dashboard is best-effort; quiet on failure.
    } finally {
      setLoaded(true);
    }
  }, [authFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <p className="text-muted-foreground mt-2">Here’s your space. Take it at your own pace.</p>

      {/* Highlight: next session + current therapist */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="border-primary-200 bg-primary-50 shadow-elevated dark:border-primary-900/50 dark:bg-primary-950/30 rounded-2xl border p-6">
          <p className="text-primary-800 dark:text-primary-300 text-sm font-semibold tracking-wide uppercase">
            Next session
          </p>
          {!loaded ? (
            <p className="text-muted-foreground mt-2 text-sm">Loading…</p>
          ) : nextSession ? (
            <>
              <p className="mt-2 font-semibold">
                {formatDateTime(nextSession.startsAt, nextSession.timezone)}
              </p>
              <p className="text-muted-foreground text-sm">with {nextSession.therapist.name}</p>
              <Link
                to="/sessions"
                className="text-action mt-3 inline-block text-sm font-semibold underline"
              >
                Manage sessions
              </Link>
            </>
          ) : (
            <>
              <p className="text-muted-foreground mt-2 text-sm">You have no upcoming sessions.</p>
              <Link
                to="/therapists"
                className="text-action mt-3 inline-block text-sm font-semibold underline"
              >
                Find a therapist
              </Link>
            </>
          )}
        </div>

        <div className="border-border bg-surface shadow-elevated rounded-2xl border p-6">
          <p className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
            Your therapist
          </p>
          {!loaded ? (
            <p className="text-muted-foreground mt-2 text-sm">Loading…</p>
          ) : selection ? (
            <>
              <p className="mt-2 font-semibold">{selection.therapist.name}</p>
              <div className="mt-3 flex gap-3 text-sm font-semibold">
                <Link
                  to={`/therapists/${selection.therapist.slug}/book`}
                  className="text-action underline"
                >
                  Book
                </Link>
                <Link to="/messages" className="text-action underline">
                  Message
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="text-muted-foreground mt-2 text-sm">
                You haven’t chosen a therapist yet.
              </p>
              <Link
                to="/matches"
                className="text-action mt-3 inline-block text-sm font-semibold underline"
              >
                See your matches
              </Link>
            </>
          )}
        </div>
      </div>

      <h2 className="text-muted-foreground mt-10 text-sm font-semibold tracking-wide uppercase">
        Continue
      </h2>
      <CardGrid
        cards={[
          {
            to: '/onboarding',
            title: 'Check-in',
            body: 'Update how you’re feeling with a short screening.',
          },
          {
            to: '/tools/mood',
            title: 'Mood check-in',
            body: 'A 15-second note on today. Private to you.',
          },
          {
            to: '/tools',
            title: 'Self-guided tools',
            body: 'Journaling and short exercises for between sessions.',
          },
          { to: '/matches', title: 'Matches', body: 'Therapists ranked for your needs and goals.' },
          { to: '/messages', title: 'Messages', body: 'Stay in touch with your therapist.' },
          { to: '/safety', title: 'Get help now', body: 'Crisis resources, always one tap away.' },
        ]}
      />
    </>
  );
}

// ─── Therapist ─────────────────────────────────────────────────────────────

function TherapistDashboard() {
  const { authFetch } = useAuth();
  const [sessions, setSessions] = useState<TherapistSessionDTO[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    authFetch<{ sessions: TherapistSessionDTO[] }>('/api/therapist/sessions')
      .then((d) => setSessions(d.sessions))
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, [authFetch]);

  return (
    <>
      <p className="text-muted-foreground mt-2">
        Your clients and the work you’ve assigned, in one place.
      </p>

      <div className="border-border bg-surface shadow-elevated mt-6 rounded-2xl border p-6">
        <p className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
          Upcoming sessions
        </p>
        {!loaded ? (
          <p className="text-muted-foreground mt-2 text-sm">Loading…</p>
        ) : sessions.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">No upcoming sessions booked.</p>
        ) : (
          <ul className="divide-border mt-3 divide-y">
            {sessions.slice(0, 6).map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium">{s.memberName}</span>
                <span className="text-muted-foreground">{formatDateTime(s.startsAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CardGrid
        cards={[
          { to: '/clients', title: 'Clients', body: 'Everyone you work with, and their progress.' },
          {
            to: '/messages',
            title: 'Messages',
            body: 'Conversations with the members you support.',
          },
          {
            to: '/tools/assigned',
            title: 'Assigned work',
            body: 'Track what each member has completed.',
          },
        ]}
      />
    </>
  );
}

// ─── Staff (admin / editor) ─────────────────────────────────────────────────

function StaffDashboard() {
  return (
    <>
      <p className="text-muted-foreground mt-2">Staff tools.</p>
      <CardGrid
        cards={[
          { to: '/therapists', title: 'Therapists', body: 'Browse the therapist directory.' },
          { to: '/items', title: 'Content', body: 'Manage example content.' },
          { to: '/safety', title: 'Crisis resources', body: 'Review the crisis resource list.' },
        ]}
      />
    </>
  );
}
