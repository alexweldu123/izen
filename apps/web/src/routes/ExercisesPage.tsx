import { Helmet } from 'react-helmet-async';
import { Link, useLoaderData, useSearchParams, type LoaderFunctionArgs } from 'react-router';
import { EXERCISE_CATEGORIES, type ExerciseDTO } from '@izone/shared';
import { apiFetch } from '../lib/api';

export async function exercisesLoader({ request }: LoaderFunctionArgs) {
  const search = new URL(request.url).search;
  return apiFetch<{ exercises: ExerciseDTO[] }>(request, `/api/exercises${search}`);
}

type ExercisesLoaderData = Awaited<ReturnType<typeof exercisesLoader>>;

const selectClass =
  'rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900';

const CATEGORY_LABEL = (c: string) =>
  c === 'CBT' ? 'CBT' : c.charAt(0) + c.slice(1).toLowerCase();

export function ExercisesPage() {
  const { exercises } = useLoaderData() as ExercisesLoaderData;
  const [params, setParams] = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <>
      <Helmet>
        <title>Exercises · izone</title>
      </Helmet>
      <Link to="/tools" className="text-primary-700 dark:text-primary-400 text-sm hover:underline">
        ← Tools
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Exercises</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Short, evidence-informed practices. Pick something that fits the time you have.
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <select
          aria-label="Category"
          className={selectClass}
          value={params.get('category') ?? ''}
          onChange={(e) => update('category', e.target.value)}
        >
          <option value="">All types</option>
          {EXERCISE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL(c)}
            </option>
          ))}
        </select>
        <select
          aria-label="Maximum duration"
          className={selectClass}
          value={params.get('maxDuration') ?? ''}
          onChange={(e) => update('maxDuration', e.target.value)}
        >
          <option value="">Any length</option>
          <option value="3">≤ 3 min</option>
          <option value="5">≤ 5 min</option>
          <option value="10">≤ 10 min</option>
        </select>
      </div>

      {exercises.length === 0 ? (
        <p className="mt-8 text-neutral-500">No exercises match those filters.</p>
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {exercises.map((e) => (
            <li key={e.id}>
              <Link
                to={`/tools/exercises/${e.slug}`}
                className="hover:border-primary-300 flex h-full flex-col rounded-2xl border border-neutral-200 p-5 transition hover:shadow-md dark:border-neutral-800"
              >
                <div className="flex items-center justify-between">
                  <span className="bg-primary-50 text-primary-800 dark:bg-primary-950/50 dark:text-primary-200 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {CATEGORY_LABEL(e.category)}
                  </span>
                  <span className="text-xs text-neutral-500">{e.durationMin} min</span>
                </div>
                <h2 className="mt-3 font-semibold">{e.title}</h2>
                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{e.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
