import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams } from 'react-router';
import type { AdminMatchDetailDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { formatDateTime } from '../lib/datetime';

const SESSION_STATUS_STYLES: Record<string, string> = {
  BOOKED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  COMPLETED: 'bg-primary-100 text-primary-800 dark:bg-primary-900/50 dark:text-primary-200',
  CANCELLED: 'bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300',
  NO_SHOW: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
};

function Stat({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="border-border bg-surface shadow-elevated rounded-2xl border p-4">
      <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${accent ?? ''}`}>{value}</p>
    </div>
  );
}

function PersonCard({
  title,
  name,
  subtitle,
  email,
  photoUrl,
  to,
  badge,
}: {
  title: string;
  name: string;
  subtitle?: string;
  email?: string;
  photoUrl?: string | null;
  to?: string;
  badge?: string | null;
}) {
  return (
    <div className="border-border bg-surface shadow-elevated rounded-2xl border p-5">
      <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{title}</p>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={name} photoUrl={photoUrl} className="h-14 w-14" />
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold">
            {to ? (
              <Link to={to} className="text-primary-700 dark:text-primary-400 hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
            {badge && (
              <span className="rounded-full bg-neutral-200 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600 uppercase dark:bg-neutral-700 dark:text-neutral-300">
                {badge}
              </span>
            )}
          </p>
          {subtitle && <p className="text-muted-foreground truncate text-sm">{subtitle}</p>}
          {email && <p className="text-muted-foreground truncate text-xs">{email}</p>}
        </div>
      </div>
    </div>
  );
}

export function AdminMatchDetailPage() {
  const { id } = useParams();
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<AdminMatchDetailDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setDetail(await authFetch<AdminMatchDetailDTO>(`/api/admin/matches/${id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load match');
    }
  }, [authFetch, id]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl">
        <Link
          to="/admin/matches"
          className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
        >
          ← All matches
        </Link>
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      </div>
    );
  }
  if (status !== 'authenticated' || detail === null) {
    return <p className="text-muted-foreground">Loading…</p>;
  }

  const { member, therapist, sessions, sessionStats, activity } = detail;

  return (
    <div className="mx-auto max-w-3xl">
      <Helmet>
        <title>
          {member.name} ↔ {therapist.name} · Admin · izone
        </title>
      </Helmet>
      <Link
        to="/admin/matches"
        className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
      >
        ← All matches
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Match detail</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Matched {formatDateTime(detail.matchedAt)}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <PersonCard
          title="Member"
          name={member.name}
          email={member.email}
          subtitle={`Joined ${formatDateTime(member.joinedAt)}`}
          badge={member.active ? null : 'Inactive'}
        />
        <PersonCard
          title="Therapist"
          name={therapist.name}
          photoUrl={therapist.photoUrl}
          subtitle={[therapist.title, therapist.credentials].filter(Boolean).join(' · ')}
          to={`/therapists/${therapist.slug}`}
        />
      </div>

      <h2 className="text-muted-foreground mt-8 text-sm font-semibold tracking-wide uppercase">
        Sessions
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total" value={sessionStats.total} />
        <Stat
          label="Upcoming"
          value={sessionStats.upcoming}
          accent="text-emerald-600 dark:text-emerald-300"
        />
        <Stat
          label="Completed"
          value={sessionStats.completed}
          accent="text-primary-700 dark:text-primary-300"
        />
        <Stat label="Cancelled" value={sessionStats.cancelled} accent="text-muted-foreground" />
      </div>

      {sessions.length > 0 && (
        <ul className="divide-border border-border bg-surface shadow-elevated mt-4 divide-y overflow-hidden rounded-2xl border">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium">{formatDateTime(s.startsAt)}</p>
                <p className="text-muted-foreground text-xs">
                  {s.durationMin} min · {s.format === 'IN_PERSON' ? 'In person' : 'Online'}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  SESSION_STATUS_STYLES[s.status] ?? 'bg-neutral-200 text-neutral-700'
                }`}
              >
                {s.status.charAt(0) + s.status.slice(1).toLowerCase().replace('_', ' ')}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="text-muted-foreground mt-8 text-sm font-semibold tracking-wide uppercase">
        Activity
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Messages" value={activity.messageCount} />
        <Stat label="Care goals" value={activity.careGoalCount} />
        <Stat label="Assignments" value={activity.assignmentCount} />
      </div>
      {activity.lastMessageAt && (
        <p className="text-muted-foreground mt-3 text-xs">
          Last message {formatDateTime(activity.lastMessageAt)}
        </p>
      )}
      <p className="text-muted-foreground mt-6 text-xs">
        Operational overview only — message contents, journals, and screening answers are part of
        the member’s clinical record and are not shown here.
      </p>
    </div>
  );
}
