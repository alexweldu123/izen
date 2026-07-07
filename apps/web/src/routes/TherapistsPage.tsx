import { Helmet } from 'react-helmet-async';
import { useLoaderData, useSearchParams, type LoaderFunctionArgs } from 'react-router';
import { THERAPIST_MODALITIES, THERAPIST_SPECIALTIES, type TherapistDTO } from '@izone/shared';
import { apiFetch, type Paginated } from '../lib/api';
import { TherapistCard } from '../components/TherapistCard';

// Browse is public; filters live in the URL so the list is server-rendered and
// shareable. Changing a filter updates the query string → react-router re-runs
// this loader.
export async function therapistsLoader({ request }: LoaderFunctionArgs) {
  const search = new URL(request.url).search;
  const data = await apiFetch<Paginated<TherapistDTO>>(request, `/api/therapists${search}`);
  return data;
}

type TherapistsLoaderData = Awaited<ReturnType<typeof therapistsLoader>>;

const selectClass =
  'rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:border-neutral-700 dark:bg-neutral-900';

export function TherapistsPage() {
  const { items, pagination } = useLoaderData() as TherapistsLoaderData;
  const [params, setParams] = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page'); // reset paging on filter change
    setParams(next, { replace: true });
  }

  return (
    <>
      <Helmet>
        <title>Find a therapist · izone</title>
        <meta
          name="description"
          content="Browse licensed therapists by specialty, approach, and more."
        />
      </Helmet>

      <h1 className="text-3xl font-bold tracking-tight">Find a therapist</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Browse our network, or{' '}
        <a href="/matches" className="text-primary-700 dark:text-primary-400 underline">
          see your personalized matches
        </a>
        .
      </p>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-3">
        <select
          aria-label="Specialty"
          className={selectClass}
          value={params.get('specialty') ?? ''}
          onChange={(e) => update('specialty', e.target.value)}
        >
          <option value="">All specialties</option>
          {THERAPIST_SPECIALTIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Approach"
          className={selectClass}
          value={params.get('modality') ?? ''}
          onChange={(e) => update('modality', e.target.value)}
        >
          <option value="">All approaches</option>
          {THERAPIST_MODALITIES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          aria-label="Therapist gender"
          className={selectClass}
          value={params.get('gender') ?? ''}
          onChange={(e) => update('gender', e.target.value)}
        >
          <option value="">Any gender</option>
          <option value="FEMALE">Female</option>
          <option value="MALE">Male</option>
          <option value="NONBINARY">Non-binary</option>
        </select>
        <form
          className="flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            const input = (e.currentTarget.elements.namedItem('q') as HTMLInputElement).value;
            update('q', input.trim());
          }}
        >
          <input
            name="q"
            type="search"
            placeholder="Search by name or keyword…"
            defaultValue={params.get('q') ?? ''}
            className={`w-full min-w-40 ${selectClass}`}
          />
        </form>
      </div>

      <p className="mt-4 text-sm text-neutral-500">
        {pagination.total} therapist{pagination.total === 1 ? '' : 's'}
      </p>

      {items.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700">
          No therapists match those filters. Try widening your search.
        </p>
      ) : (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <li key={t.id}>
              <TherapistCard therapist={t} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
