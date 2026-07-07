import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLoaderData, useNavigate, type LoaderFunctionArgs } from 'react-router';
import type { SelectionDTO, TherapistDTO } from '@izone/shared';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { AcceptingBadge, SpecialtyChips } from '../components/TherapistCard';
import { TherapistMap } from '../components/TherapistMap';

export async function therapistProfileLoader({ request, params }: LoaderFunctionArgs) {
  const slug = params['slug'];
  if (!slug) return { therapist: null as TherapistDTO | null };
  try {
    const therapist = await apiFetch<TherapistDTO>(request, `/api/therapists/${slug}`);
    return { therapist };
  } catch (err) {
    if (err instanceof Response && err.status === 404)
      return { therapist: null as TherapistDTO | null };
    throw err;
  }
}

type ProfileLoaderData = Awaited<ReturnType<typeof therapistProfileLoader>>;

export function TherapistProfilePage() {
  const { therapist } = useLoaderData() as ProfileLoaderData;

  if (!therapist) {
    return (
      <>
        <Helmet>
          <title>Therapist not found · izone</title>
        </Helmet>
        <h1 className="text-2xl font-bold">Therapist not found</h1>
        <p className="mt-4">
          <Link to="/therapists" className="text-primary-700 dark:text-primary-400 underline">
            Back to all therapists
          </Link>
        </p>
      </>
    );
  }

  return (
    <article className="max-w-3xl">
      <Helmet>
        <title>{`${therapist.name} · izone`}</title>
        <meta name="description" content={therapist.bio} />
      </Helmet>

      <Link
        to="/therapists"
        className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
      >
        ← All therapists
      </Link>

      <header className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={therapist.name} photoUrl={therapist.photoUrl} className="h-20 w-20" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {therapist.name}
            {therapist.credentials ? `, ${therapist.credentials}` : ''}
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400">{therapist.title}</p>
          <div className="mt-2 flex items-center gap-3 text-sm text-neutral-500">
            <AcceptingBadge accepting={therapist.acceptingNewClients} />
            <span>{therapist.yearsExperience} yrs experience</span>
          </div>
        </div>
      </header>

      {/* Intro video */}
      <div className="mt-8 aspect-video w-full overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
        {therapist.introVideoUrl ? (
          <iframe
            src={therapist.introVideoUrl}
            title={`${therapist.name} introduction`}
            className="h-full w-full"
            allow="accelerometer; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-500">
            Intro video coming soon
          </div>
        )}
      </div>

      <Section title="About">
        <p className="leading-relaxed whitespace-pre-line text-neutral-800 dark:text-neutral-200">
          {therapist.bio}
        </p>
      </Section>

      <Section title="Specialties">
        <SpecialtyChips items={therapist.specialties} />
      </Section>

      <Section title="Approaches">
        <SpecialtyChips items={therapist.modalities} />
      </Section>

      {therapist.languages.length > 0 && (
        <Section title="Languages">
          <p className="text-neutral-700 dark:text-neutral-300">{therapist.languages.join(', ')}</p>
        </Section>
      )}

      <Section title="Location & sessions">
        <p className="text-neutral-700 dark:text-neutral-300">
          {therapist.city
            ? [therapist.city, therapist.region, therapist.country].filter(Boolean).join(', ')
            : 'Location not listed'}
        </p>
        {therapist.sessionFormats.length > 0 && (
          <div className="mt-2">
            <SpecialtyChips
              items={therapist.sessionFormats.map((f) => (f === 'ONLINE' ? 'Online' : 'In person'))}
            />
          </div>
        )}
        <TherapistMap
          city={therapist.city}
          region={therapist.region}
          country={therapist.country}
          name={therapist.name}
        />
      </Section>

      <div className="mt-10 border-t border-neutral-200 pt-6 dark:border-neutral-800">
        <ChooseAction therapist={therapist} />
      </div>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function ChooseAction({ therapist }: { therapist: TherapistDTO }) {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [chosen, setChosen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function message() {
    setError(null);
    try {
      const { conversation } = await authFetch<{ conversation: { id: string } }>(
        '/api/conversations',
        { method: 'POST', body: JSON.stringify({ therapistId: therapist.id }) },
      );
      navigate(`/messages/${conversation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open conversation');
    }
  }

  if (!therapist.acceptingNewClients) {
    return (
      <p className="text-sm text-neutral-500">
        {therapist.name.split(' ')[0]} isn't accepting new clients right now.{' '}
        <Link to="/therapists" className="text-primary-700 dark:text-primary-400 underline">
          Browse others
        </Link>
        .
      </p>
    );
  }

  if (status !== 'authenticated') {
    return (
      <Link
        to="/login"
        className="bg-primary-700 hover:bg-primary-800 inline-flex items-center rounded-full px-6 py-3 text-sm font-semibold text-white transition"
      >
        Log in to choose this therapist
      </Link>
    );
  }

  if (chosen) {
    return (
      <div className="rounded-lg bg-green-50 p-4 dark:bg-green-950/40">
        <p className="text-sm font-medium text-green-800 dark:text-green-300">
          ✓ {therapist.name} is now your selected therapist.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link
            to={`/therapists/${therapist.slug}/book`}
            className="bg-primary-700 hover:bg-primary-800 inline-flex items-center rounded-full px-6 py-2.5 text-sm font-semibold text-white transition"
          >
            Book a session
          </Link>
          <button
            type="button"
            onClick={message}
            className="inline-flex items-center rounded-full border border-neutral-300 px-6 py-2.5 text-sm font-semibold transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            Message
          </button>
        </div>
      </div>
    );
  }

  async function choose() {
    setBusy(true);
    setError(null);
    try {
      await authFetch<SelectionDTO>('/api/matching/selection', {
        method: 'POST',
        body: JSON.stringify({ therapistId: therapist.id }),
      });
      setChosen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not select therapist');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={choose}
          disabled={busy}
          className="bg-primary-700 hover:bg-primary-800 inline-flex items-center rounded-full px-6 py-3 text-sm font-semibold text-white transition disabled:opacity-60"
        >
          {busy ? 'Selecting…' : 'Choose this therapist'}
        </button>
        <Link
          to={`/therapists/${therapist.slug}/book`}
          className="inline-flex items-center rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Book a session
        </Link>
        <button
          type="button"
          onClick={message}
          className="inline-flex items-center rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Message
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
