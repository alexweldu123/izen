import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import { MOOD_FACTORS, type MoodCheckInDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/datetime';

const MOODS = [
  { value: 1, emoji: '😔', label: 'Very low' },
  { value: 2, emoji: '🙁', label: 'Low' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Good' },
  { value: 5, emoji: '😄', label: 'Great' },
];

export function MoodPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [recent, setRecent] = useState<MoodCheckInDTO[]>([]);
  const [mood, setMood] = useState<number | null>(null);
  const [factors, setFactors] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ checkIns: MoodCheckInDTO[] }>('/api/mood');
      setRecent(data.checkIns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load check-ins');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  async function submit() {
    if (mood === null) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch('/api/mood', {
        method: 'POST',
        body: JSON.stringify({ mood, factors, note: note.trim() || undefined }),
      });
      setMood(null);
      setFactors([]);
      setNote('');
      setSaved(true);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  if (status !== 'authenticated') return <p className="text-neutral-500">Loading…</p>;

  return (
    <div className="max-w-xl">
      <Helmet>
        <title>Mood check-in · izone</title>
      </Helmet>
      <Link to="/tools" className="text-primary-700 dark:text-primary-400 text-sm hover:underline">
        ← Tools
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">How are you feeling right now?</h1>
      <p className="mt-1 text-sm text-neutral-500">Takes about 15 seconds. Just for you.</p>

      <div className="mt-6 flex justify-between gap-2">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => {
              setMood(m.value);
              setSaved(false);
            }}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl border p-3 transition ${
              mood === m.value
                ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                : 'border-neutral-200 hover:border-neutral-300 dark:border-neutral-800'
            }`}
          >
            <span className="text-2xl">{m.emoji}</span>
            <span className="text-xs text-neutral-600 dark:text-neutral-400">{m.label}</span>
          </button>
        ))}
      </div>

      {mood !== null && (
        <div className="mt-5">
          <p className="text-sm font-medium">What's affecting it? (optional)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MOOD_FACTORS.map((f) => (
              <label
                key={f}
                className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${
                  factors.includes(f)
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                    : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={factors.includes(f)}
                  onChange={() =>
                    setFactors((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]))
                  }
                />
                {f}
              </label>
            ))}
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Add a note (optional)"
            className="focus:border-primary-500 focus:ring-primary-500 mt-3 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
          />
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="bg-primary-700 hover:bg-primary-800 mt-3 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save check-in'}
          </button>
        </div>
      )}

      {saved && (
        <p className="mt-3 text-sm text-green-700 dark:text-green-400">
          Saved. Take care of yourself today. 💚
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {recent.length > 0 && (
        <section className="mt-10">
          <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">
            Recent check-ins
          </h2>
          <ul className="mt-3 space-y-2">
            {recent.slice(0, 14).map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-3 rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-800"
              >
                <span className="text-xl">
                  {MOODS.find((m) => m.value === c.mood)?.emoji ?? '•'}
                </span>
                <div className="flex-1">
                  <span className="text-neutral-500">{formatDateTime(c.createdAt)}</span>
                  {c.factors.length > 0 && (
                    <span className="text-neutral-400"> · {c.factors.join(', ')}</span>
                  )}
                  {c.note && <p className="text-neutral-700 dark:text-neutral-300">{c.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
