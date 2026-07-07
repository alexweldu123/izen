import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import {
  CARE_GOAL_STATUSES,
  type CareGoalDTO,
  type CareGoalStatus,
  type ClientSummaryDTO,
} from '@izone/shared';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/datetime';

const STATUS_STYLES: Record<CareGoalStatus, string> = {
  ACTIVE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  ACHIEVED: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300',
  PAUSED: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  DISCONTINUED: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
};

const STATUS_LABELS: Record<CareGoalStatus, string> = {
  ACTIVE: 'Active',
  ACHIEVED: 'Achieved',
  PAUSED: 'Paused',
  DISCONTINUED: 'Discontinued',
};

export function CareGoalsPage() {
  const { status, user, authFetch } = useAuth();
  const navigate = useNavigate();
  const isTherapist = user?.role === 'THERAPIST';
  const [list, setList] = useState<CareGoalDTO[] | null>(null);
  const [clients, setClients] = useState<ClientSummaryDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Therapist create form
  const [memberId, setMemberId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [progressNote, setProgressNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<{ goals: CareGoalDTO[] }>('/api/care-goals');
      setList(data.goals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load care goals');
    }
  }, [authFetch]);

  const loadClients = useCallback(async () => {
    try {
      const data = await authFetch<{ clients: ClientSummaryDTO[] }>('/api/therapist/clients');
      setClients(data.clients);
    } catch {
      // A therapist with no clients yet just gets an empty picker.
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') {
      void load();
      if (isTherapist) void loadClients();
    }
  }, [status, isTherapist, navigate, load, loadClients]);

  async function create() {
    if (!memberId || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await authFetch('/api/care-goals', {
        method: 'POST',
        body: JSON.stringify({
          memberId,
          title: title.trim(),
          description: description.trim() || undefined,
          targetDate: targetDate || undefined,
          progressNote: progressNote.trim() || undefined,
        }),
      });
      setTitle('');
      setDescription('');
      setTargetDate('');
      setProgressNote('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create goal');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: string, next: CareGoalStatus) {
    try {
      await authFetch(`/api/care-goals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update goal');
    }
  }

  async function remove(id: string) {
    try {
      await authFetch(`/api/care-goals/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete goal');
    }
  }

  if (status !== 'authenticated' || list === null)
    return <p className="text-neutral-500">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl">
      <Helmet>
        <title>{isTherapist ? 'Care goals' : 'Your care goals'} · izone</title>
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
        {isTherapist ? 'Care goals you’ve set' : 'Your care goals'}
      </h1>
      <p className="mt-1 text-sm text-neutral-500">
        {isTherapist
          ? 'Treatment goals you’ve set with the members you work with.'
          : 'Goals your therapist has set with you. Talk to them about your progress.'}
      </p>

      {isTherapist && (
        <div className="mt-6 rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
          <h2 className="text-sm font-semibold">Set a new goal</h2>
          <div className="mt-3 space-y-3">
            <select
              aria-label="Member"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              <option value="">Choose a member…</option>
              {clients.map((c) => (
                <option key={c.memberId} value={c.memberId}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal title (e.g. Re-establish a sleep routine)"
              maxLength={200}
              className="focus:border-primary-500 focus:ring-primary-500 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="What does success look like? (optional)"
              className="focus:border-primary-500 focus:ring-primary-500 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
            />
            <label className="block text-sm">
              <span className="text-neutral-500">Target date (optional)</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1 block rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </label>
            <button
              type="button"
              onClick={create}
              disabled={busy || !memberId || !title.trim()}
              className="bg-primary-700 hover:bg-primary-800 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Set goal'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {list.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700">
          No care goals yet.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map((g) => (
            <li
              key={g.id}
              className="rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-neutral-500">
                    {isTherapist ? `for ${g.counterpartName}` : `from ${g.counterpartName}`} ·{' '}
                    {formatDateTime(g.createdAt)}
                    {g.targetDate && <> · target {formatDateTime(g.targetDate)}</>}
                  </p>
                  <p className="mt-1 font-semibold">{g.title}</p>
                  {g.description && (
                    <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
                      {g.description}
                    </p>
                  )}
                  {g.progressNote && (
                    <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                      “{g.progressNote}”
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[g.status]}`}
                >
                  {STATUS_LABELS[g.status]}
                </span>
              </div>

              {isTherapist && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Goal status"
                    value={g.status}
                    onChange={(e) => changeStatus(g.id, e.target.value as CareGoalStatus)}
                    className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  >
                    {CARE_GOAL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => remove(g.id)}
                    className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                  >
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
