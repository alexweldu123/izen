import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import { JOURNAL_PROMPTS, type JournalEntryDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/datetime';

export function JournalPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<JournalEntryDTO[]>([]);
  const [prompt, setPrompt] = useState<string>(''); // '' = freeform
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ entries: JournalEntryDTO[] }>('/api/journal');
      setEntries(data.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load journal');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  async function save() {
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch('/api/journal', {
        method: 'POST',
        body: JSON.stringify({
          kind: prompt ? 'GUIDED' : 'FREEFORM',
          prompt: prompt || undefined,
          body: body.trim(),
        }),
      });
      setBody('');
      setPrompt('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  async function toggleShare(entry: JournalEntryDTO) {
    try {
      await authFetch(`/api/journal/${entry.id}/share`, {
        method: 'POST',
        body: JSON.stringify({ shared: !entry.sharedWithTherapist }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update sharing');
    }
  }

  if (status !== 'authenticated') return <p className="text-neutral-500">Loading…</p>;

  return (
    <div className="max-w-2xl">
      <Helmet>
        <title>Journal · izone</title>
      </Helmet>
      <Link to="/tools" className="text-primary-700 dark:text-primary-400 text-sm hover:underline">
        ← Tools
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Journal</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Encrypted and private. Nothing is shared with your therapist unless you choose to share it.
      </p>

      <div className="mt-6 rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
        <label htmlFor="prompt" className="text-sm font-medium">
          Start with a prompt, or write freely
        </label>
        <select
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        >
          <option value="">Free writing (no prompt)</option>
          {JOURNAL_PROMPTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {prompt && (
          <p className="text-primary-700 dark:text-primary-400 mt-2 text-sm italic">{prompt}</p>
        )}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          placeholder="Write whatever's on your mind…"
          className="focus:border-primary-500 focus:ring-primary-500 mt-3 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy || !body.trim()}
          className="bg-primary-700 hover:bg-primary-800 mt-3 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save entry'}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <section className="mt-8 space-y-4">
        {entries.map((e) => (
          <article
            key={e.id}
            className="rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-neutral-500">{formatDateTime(e.createdAt)}</span>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={e.sharedWithTherapist}
                  onChange={() => toggleShare(e)}
                />
                {e.sharedWithTherapist ? 'Shared with therapist' : 'Private'}
              </label>
            </div>
            {e.prompt && (
              <p className="text-primary-700 dark:text-primary-400 mt-2 text-sm italic">
                {e.prompt}
              </p>
            )}
            <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-800 dark:text-neutral-200">
              {e.body}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}
