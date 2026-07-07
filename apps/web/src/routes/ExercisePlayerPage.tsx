import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import type { ExerciseDTO } from '@izone/shared';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';

export async function exerciseLoader({ request, params }: LoaderFunctionArgs) {
  const slug = params['slug'];
  if (!slug) return { exercise: null as ExerciseDTO | null };
  try {
    const exercise = await apiFetch<ExerciseDTO>(request, `/api/exercises/${slug}`);
    return { exercise };
  } catch (err) {
    if (err instanceof Response && err.status === 404)
      return { exercise: null as ExerciseDTO | null };
    throw err;
  }
}

type ExerciseLoaderData = Awaited<ReturnType<typeof exerciseLoader>>;

export function ExercisePlayerPage() {
  const { exercise } = useLoaderData() as ExerciseLoaderData;
  const { status, authFetch } = useAuth();
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!exercise) {
    return (
      <>
        <Helmet>
          <title>Exercise not found · izone</title>
        </Helmet>
        <h1 className="text-2xl font-bold">Exercise not found</h1>
        <Link
          to="/tools/exercises"
          className="text-primary-700 dark:text-primary-400 mt-4 inline-block underline"
        >
          Back to exercises
        </Link>
      </>
    );
  }

  async function complete() {
    setBusy(true);
    setError(null);
    try {
      await authFetch(`/api/exercises/${exercise!.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ note: note.trim() || undefined }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="max-w-2xl">
      <Helmet>
        <title>{`${exercise.title} · izone`}</title>
      </Helmet>
      <Link
        to="/tools/exercises"
        className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
      >
        ← Exercises
      </Link>
      <div className="mt-2 flex items-center gap-3 text-sm text-neutral-500">
        <span className="bg-primary-50 text-primary-800 dark:bg-primary-950/50 dark:text-primary-200 rounded-full px-2.5 py-0.5 font-medium">
          {exercise.category === 'CBT'
            ? 'CBT'
            : exercise.category.charAt(0) + exercise.category.slice(1).toLowerCase()}
        </span>
        <span>{exercise.durationMin} min</span>
      </div>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{exercise.title}</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">{exercise.summary}</p>

      <ol className="mt-6 space-y-3">
        {exercise.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="bg-primary-100 text-primary-800 dark:bg-primary-900/60 dark:text-primary-200 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {i + 1}
            </span>
            <p className="pt-0.5 text-neutral-800 dark:text-neutral-200">{s}</p>
          </li>
        ))}
      </ol>

      <div className="mt-8 border-t border-neutral-200 pt-6 dark:border-neutral-800">
        {done ? (
          <p className="rounded-lg bg-green-50 p-4 text-sm font-medium text-green-800 dark:bg-green-950/40 dark:text-green-300">
            ✓ Nicely done. This is saved to your activity.
          </p>
        ) : status === 'authenticated' ? (
          <div>
            <label htmlFor="note" className="text-sm font-medium">
              How did that feel? (optional, private)
            </label>
            <textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="focus:border-primary-500 focus:ring-primary-500 mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
            />
            <button
              type="button"
              onClick={complete}
              disabled={busy}
              className="bg-primary-700 hover:bg-primary-800 mt-3 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Mark complete'}
            </button>
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
          </div>
        ) : (
          <Link to="/login" className="text-primary-700 dark:text-primary-400 underline">
            Log in to track your practice
          </Link>
        )}
      </div>
    </article>
  );
}
