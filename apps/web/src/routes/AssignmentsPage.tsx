import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { AssignmentDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/datetime';

export function AssignmentsPage() {
  const { status, user, authFetch } = useAuth();
  const navigate = useNavigate();
  const isTherapist = user?.role === 'THERAPIST';
  const [list, setList] = useState<AssignmentDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ assignments: AssignmentDTO[] }>('/api/assignments');
      setList(data.assignments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load assignments');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  async function markDone(id: string) {
    try {
      await authFetch(`/api/assignments/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update');
    }
  }

  if (status !== 'authenticated' || list === null)
    return <p className="text-muted-foreground">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl">
      <Helmet>
        <title>{isTherapist ? 'Assigned work' : 'Assigned to you'} · izone</title>
      </Helmet>
      {!isTherapist && (
        <Link
          to="/tools"
          className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
        >
          ← Tools
        </Link>
      )}
      <h1 className="mt-1 text-2xl font-bold tracking-tight">
        {isTherapist ? 'Work you’ve assigned' : 'Assigned to you'}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {isTherapist
          ? 'Track what each member has completed.'
          : 'Suggestions from your therapist. Complete them whenever you’re ready.'}
      </p>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {list.length === 0 ? (
        <p className="border-border-strong text-muted-foreground mt-8 rounded-lg border border-dashed p-8 text-center">
          Nothing here yet.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map((a) => (
            <li key={a.id} className="border-border rounded-2xl border p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-muted-foreground text-xs">
                    {a.kind === 'EXERCISE' ? 'Exercise' : 'Journal prompt'} ·{' '}
                    {isTherapist ? `for ${a.counterpartName}` : `from ${a.counterpartName}`} ·{' '}
                    {formatDateTime(a.assignedAt)}
                  </p>
                  <p className="mt-1 font-semibold">
                    {a.kind === 'EXERCISE' ? a.exercise?.title : a.prompt}
                  </p>
                  {a.note && <p className="text-muted-foreground mt-1 text-sm">“{a.note}”</p>}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    a.status === 'COMPLETED'
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                  }`}
                >
                  {a.status === 'COMPLETED' ? 'Completed' : 'To do'}
                </span>
              </div>

              {!isTherapist && a.status === 'ASSIGNED' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {a.kind === 'EXERCISE' && a.exercise && (
                    <Link
                      to={`/tools/exercises/${a.exercise.slug}`}
                      className="bg-primary-700 hover:bg-primary-800 rounded-full px-4 py-2 text-sm font-semibold text-white transition"
                    >
                      Open exercise
                    </Link>
                  )}
                  {a.kind === 'JOURNAL_PROMPT' && (
                    <Link
                      to="/tools/journal"
                      className="bg-primary-700 hover:bg-primary-800 rounded-full px-4 py-2 text-sm font-semibold text-white transition"
                    >
                      Journal on this
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => markDone(a.id)}
                    className="border-border-strong hover:bg-muted rounded-full border px-4 py-2 text-sm font-medium transition"
                  >
                    Mark done
                  </button>
                </div>
              )}
              {a.status === 'COMPLETED' && a.completedAt && (
                <p className="mt-2 text-xs text-green-700 dark:text-green-400">
                  Completed {formatDateTime(a.completedAt)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
