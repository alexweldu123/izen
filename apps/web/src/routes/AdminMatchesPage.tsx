import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { AdminMatchesDTO, AdminMatchDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { formatDateTime } from '../lib/datetime';

interface StatCard {
  label: string;
  value: number;
  hint: string;
  accent: string;
}

function StatCards({ stats }: { stats: AdminMatchesDTO['stats'] }) {
  const cards: StatCard[] = [
    {
      label: 'Total matches',
      value: stats.totalMatches,
      hint: 'Members with a chosen therapist',
      accent: 'text-primary-700 dark:text-primary-300',
    },
    {
      label: 'Therapists matched',
      value: stats.therapistsMatched,
      hint: 'Therapists with ≥1 member',
      accent: 'text-teal-600 dark:text-teal-300',
    },
    {
      label: 'Upcoming sessions',
      value: stats.upcomingSessions,
      hint: 'Booked & in the future',
      accent: 'text-emerald-600 dark:text-emerald-300',
    },
    {
      label: 'Awaiting first session',
      value: stats.matchesWithoutSession,
      hint: 'Matched but never booked',
      accent: 'text-amber-600 dark:text-amber-300',
    },
  ];
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <div
          key={c.label}
          className="border-border bg-surface shadow-elevated rounded-2xl border p-5"
        >
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {c.label}
          </p>
          <p className={`mt-2 text-3xl font-bold tabular-nums ${c.accent}`}>{c.value}</p>
          <p className="text-muted-foreground mt-1 text-xs">{c.hint}</p>
        </div>
      ))}
    </div>
  );
}

function MatchRow({ m }: { m: AdminMatchDTO }) {
  return (
    <tr className="border-border hover:bg-primary-50/50 dark:hover:bg-primary-950/20 border-t transition">
      {/* Member */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={m.member.name} className="h-10 w-10" />
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-medium">
              <span className="truncate">{m.member.name}</span>
              {!m.member.active && (
                <span className="rounded-full bg-neutral-200 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600 uppercase dark:bg-neutral-700 dark:text-neutral-300">
                  Inactive
                </span>
              )}
            </p>
            <p className="text-muted-foreground truncate text-xs">{m.member.email}</p>
          </div>
        </div>
      </td>

      {/* Therapist */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={m.therapist.name} photoUrl={m.therapist.photoUrl} className="h-10 w-10" />
          <div className="min-w-0">
            <Link
              to={`/therapists/${m.therapist.slug}`}
              className="text-primary-700 dark:text-primary-400 truncate font-medium hover:underline"
            >
              {m.therapist.name}
            </Link>
            {m.therapist.title && (
              <p className="text-muted-foreground truncate text-xs">{m.therapist.title}</p>
            )}
          </div>
        </div>
      </td>

      {/* Matched on */}
      <td className="text-muted-foreground px-4 py-3 text-sm whitespace-nowrap">
        {formatDateTime(m.matchedAt)}
      </td>

      {/* Sessions */}
      <td className="px-4 py-3">
        {m.sessionCount === 0 ? (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
            No sessions yet
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium tabular-nums">{m.sessionCount} total</span>
            {m.upcomingSessionCount > 0 && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                {m.upcomingSessionCount} upcoming
              </span>
            )}
          </div>
        )}
      </td>

      {/* Drill in */}
      <td className="px-4 py-3 text-right">
        <Link
          to={`/admin/matches/${m.id}`}
          className="text-primary-700 dark:text-primary-400 text-sm font-medium whitespace-nowrap hover:underline"
        >
          View →
        </Link>
      </td>
    </tr>
  );
}

export function AdminMatchesPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminMatchesDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await authFetch<AdminMatchesDTO>('/api/admin/matches'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load matches');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.matches;
    return data.matches.filter(
      (m) =>
        m.member.name.toLowerCase().includes(q) ||
        m.member.email.toLowerCase().includes(q) ||
        m.therapist.name.toLowerCase().includes(q),
    );
  }, [data, query]);

  if (status !== 'authenticated' || data === null) {
    return error ? (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    ) : (
      <p className="text-muted-foreground">Loading…</p>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Helmet>
        <title>Matches · Admin · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Member ↔ therapist matches</h1>
      <p className="text-muted-foreground mt-2">
        Every member’s current chosen therapist, with their session activity.
      </p>

      <StatCards stats={data.stats} />

      <div className="mt-8 flex items-center justify-between gap-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by member, email, or therapist…"
          className="border-border bg-surface focus:border-primary-500 focus:ring-primary-500 w-full max-w-sm rounded-full border px-4 py-2 text-sm outline-none focus:ring-1"
        />
        <span className="text-muted-foreground shrink-0 text-sm">
          {filtered.length} of {data.matches.length}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="border-border bg-surface shadow-elevated mt-4 overflow-hidden rounded-2xl border">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-muted-foreground bg-neutral-50 text-xs font-semibold tracking-wide uppercase dark:bg-neutral-900/50">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Therapist</th>
                <th className="px-4 py-3">Matched</th>
                <th className="px-4 py-3">Sessions</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <MatchRow key={m.id} m={m} />
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <p className="text-muted-foreground p-10 text-center">
            {data.matches.length === 0
              ? 'No matches yet — members haven’t chosen a therapist.'
              : 'No matches for that search.'}
          </p>
        )}
      </div>
    </div>
  );
}
