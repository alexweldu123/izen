import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { RankedMatchDTO, SelectionDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { TherapistCard } from '../components/TherapistCard';

interface MatchesPayload {
  matches: RankedMatchDTO[];
  screened: boolean;
}

export function MatchesPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<MatchesPayload | null>(null);
  const [selection, setSelection] = useState<SelectionDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [choosingId, setChoosingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, s] = await Promise.all([
        authFetch<MatchesPayload>('/api/matching/matches'),
        authFetch<{ selection: SelectionDTO | null }>('/api/matching/selection'),
      ]);
      setData(m);
      setSelection(s.selection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load matches');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/register');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  async function choose(therapistId: string) {
    setChoosingId(therapistId);
    setError(null);
    try {
      const sel = await authFetch<SelectionDTO>('/api/matching/selection', {
        method: 'POST',
        body: JSON.stringify({ therapistId }),
      });
      setSelection(sel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not select therapist');
    } finally {
      setChoosingId(null);
    }
  }

  if (status !== 'authenticated' || loading) {
    return <p className="text-neutral-500">Loading your matches…</p>;
  }

  return (
    <>
      <Helmet>
        <title>Your matches · izone</title>
      </Helmet>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Your matches</h1>
        <button
          type="button"
          onClick={load}
          className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Re-match
        </button>
      </div>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Ranked for you from your check-in and goals. You can choose or change your therapist any
        time.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {data && !data.screened && (
        <div className="border-primary-200 bg-primary-50 dark:border-primary-900/50 dark:bg-primary-950/30 mt-4 rounded-xl border p-4 text-sm">
          For matches tailored to how you're feeling,{' '}
          <Link
            to="/onboarding"
            className="text-primary-800 dark:text-primary-200 font-semibold underline"
          >
            complete your check-in
          </Link>
          . Until then, we're ranking by availability and your preferences.
        </div>
      )}

      {selection && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-900/50 dark:bg-green-950/30">
          <p className="text-sm">
            <span className="font-semibold">Your therapist:</span> {selection.therapist.name} —{' '}
            <Link
              to={`/therapists/${selection.therapist.slug}`}
              className="text-primary-700 dark:text-primary-400 underline"
            >
              view profile
            </Link>
          </p>
        </div>
      )}

      {data && data.matches.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700">
          No therapists are accepting new clients right now. Please check back soon.
        </p>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2">
          {data?.matches.map((m, i) => {
            const isSelected = selection?.therapist.id === m.therapist.id;
            return (
              <li key={m.therapist.id}>
                <TherapistCard
                  therapist={m.therapist}
                  reasons={i === 0 ? ['Top match for you', ...m.reasons] : m.reasons}
                  action={
                    isSelected ? (
                      <span className="inline-flex items-center rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-800 dark:bg-green-900/50 dark:text-green-300">
                        ✓ Selected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => choose(m.therapist.id)}
                        disabled={choosingId !== null}
                        className="bg-primary-700 hover:bg-primary-800 rounded-full px-5 py-2 text-sm font-semibold text-white transition disabled:opacity-60"
                      >
                        {choosingId === m.therapist.id ? 'Selecting…' : 'Choose'}
                      </button>
                    )
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
