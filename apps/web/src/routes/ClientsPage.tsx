import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { ClientSummaryDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { formatDateTime } from '../lib/datetime';

export function ClientsPage() {
  const { status, user, authFetch } = useAuth();
  const navigate = useNavigate();
  const [clients, setClients] = useState<ClientSummaryDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ clients: ClientSummaryDTO[] }>('/api/therapist/clients');
      setClients(data.clients);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load clients');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  if (status !== 'authenticated') return <p className="text-neutral-500">Loading…</p>;
  if (user?.role !== 'THERAPIST') {
    return <p className="text-neutral-500">This area is for therapists.</p>;
  }
  if (clients === null) return <p className="text-neutral-500">Loading your clients…</p>;

  return (
    <>
      <Helmet>
        <title>Clients · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Your clients</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Members who’ve chosen you, messaged you, or booked with you.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {clients.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700">
          No clients yet.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {clients.map((c) => (
            <li key={c.memberId}>
              <Link
                to={`/clients/${c.memberId}`}
                className="hover:border-primary-300 flex h-full gap-4 rounded-2xl border border-neutral-200 bg-white p-5 transition hover:shadow-md dark:border-neutral-800 dark:bg-neutral-900"
              >
                <Avatar name={c.name} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-neutral-500">
                    {c.nextSessionAt
                      ? `Next session ${formatDateTime(c.nextSessionAt)}`
                      : 'No upcoming session'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {c.unreadMessages > 0 && (
                      <span className="bg-primary-100 text-primary-800 dark:bg-primary-900/50 dark:text-primary-200 rounded-full px-2 py-0.5 font-medium">
                        {c.unreadMessages} new message{c.unreadMessages === 1 ? '' : 's'}
                      </span>
                    )}
                    {c.openAssignments > 0 && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                        {c.openAssignments} open task{c.openAssignments === 1 ? '' : 's'}
                      </span>
                    )}
                    {c.sharedJournalCount > 0 && (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                        {c.sharedJournalCount} shared entr{c.sharedJournalCount === 1 ? 'y' : 'ies'}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
