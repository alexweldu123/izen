import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { ConversationDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { formatDateTime } from '../lib/datetime';

export function MessagesPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [list, setList] = useState<ConversationDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ conversations: ConversationDTO[] }>('/api/conversations');
      setList(data.conversations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load messages');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  if (status !== 'authenticated' || list === null) {
    return <p className="text-neutral-500">Loading your messages…</p>;
  }

  return (
    <>
      <Helmet>
        <title>Messages · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Messages</h1>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {list.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700">
          No conversations yet. Open a therapist's profile and choose “Message” to start one.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-neutral-200 dark:divide-neutral-800">
          {list.map((c) => (
            <li key={c.id}>
              <Link
                to={`/messages/${c.id}`}
                className="flex items-center gap-4 py-4 transition hover:opacity-80"
              >
                <Avatar
                  name={c.counterpartName}
                  photoUrl={c.therapist.photoUrl}
                  className="h-12 w-12"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{c.counterpartName}</span>
                    {c.lastMessageAt && (
                      <span className="shrink-0 text-xs text-neutral-500">
                        {formatDateTime(c.lastMessageAt)}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm text-neutral-500">
                    {c.lastMessageAt ? 'Tap to open the conversation' : 'No messages yet'}
                  </p>
                </div>
                {c.unreadCount > 0 && (
                  <span className="bg-primary-600 flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-semibold text-white">
                    {c.unreadCount}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
