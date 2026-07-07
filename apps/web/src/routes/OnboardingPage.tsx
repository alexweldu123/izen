import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLoaderData, useNavigate, type LoaderFunctionArgs } from 'react-router';
import type { AssessmentResultDTO, InstrumentDTO, SafetyAction } from '@izone/shared';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { CrisisResources } from '../components/CrisisResources';

// Instruments are public (no PHI), so they load via an SSR loader for a fast
// first paint. Everything after submission is authenticated + client-driven.
export async function onboardingLoader({ request }: LoaderFunctionArgs) {
  const data = await apiFetch<{ instruments: InstrumentDTO[] }>(
    request,
    '/api/screening/instruments',
  );
  const byKey = new Map(data.instruments.map((i) => [i.key, i]));
  return { gad7: byKey.get('GAD7')!, phq9: byKey.get('PHQ9')! };
}

type OnboardingLoaderData = Awaited<ReturnType<typeof onboardingLoader>>;

type Step = 'gad7' | 'phq9' | 'safety' | 'results' | 'preferences' | 'done';

const MODALITY_OPTIONS = ['CBT', 'Mindfulness', 'Talk therapy', 'EMDR', 'Couples', 'Family'];
const GOAL_OPTIONS = [
  'Reduce anxiety',
  'Improve mood',
  'Better sleep',
  'Manage stress',
  'Process grief',
  'Build relationships',
];

export function OnboardingPage() {
  const { gad7, phq9 } = useLoaderData() as OnboardingLoaderData;
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('gad7');
  const [gad7Result, setGad7Result] = useState<AssessmentResultDTO | null>(null);
  const [phq9Result, setPhq9Result] = useState<AssessmentResultDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Gate: send anonymous visitors to register (after the silent refresh settles).
  useEffect(() => {
    if (status === 'anonymous') navigate('/register');
  }, [status, navigate]);

  if (status !== 'authenticated') {
    return <p className="text-neutral-500">Loading…</p>;
  }

  async function submit(instrument: 'GAD7' | 'PHQ9', answers: number[]) {
    setSubmitting(true);
    setError(null);
    try {
      const result = await authFetch<AssessmentResultDTO>('/api/screening/assessments', {
        method: 'POST',
        body: JSON.stringify({ instrument, answers }),
      });
      if (instrument === 'GAD7') {
        setGad7Result(result);
        setStep('phq9');
      } else {
        setPhq9Result(result);
        // PHQ-9 Q9 (or a severe band) raises a crisis overlay before results.
        setStep(result.safetyAction.showCrisisResources ? 'safety' : 'results');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Helmet>
        <title>Your check-in · izone</title>
      </Helmet>

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {step === 'gad7' && (
        <ScreeningStep
          instrument={gad7}
          stepLabel="Step 1 of 2"
          submitting={submitting}
          onComplete={(answers) => submit('GAD7', answers)}
        />
      )}

      {step === 'phq9' && (
        <ScreeningStep
          instrument={phq9}
          stepLabel="Step 2 of 2"
          submitting={submitting}
          onComplete={(answers) => submit('PHQ9', answers)}
        />
      )}

      {step === 'safety' && phq9Result && (
        <SafetyInterstitial
          action={phq9Result.safetyAction}
          onContinue={() => setStep('results')}
        />
      )}

      {step === 'results' && gad7Result && phq9Result && (
        <Results results={[gad7Result, phq9Result]} onContinue={() => setStep('preferences')} />
      )}

      {step === 'preferences' && (
        <PreferencesStep
          submit={async (input) => {
            setSubmitting(true);
            setError(null);
            try {
              await authFetch('/api/care-preferences', {
                method: 'PUT',
                body: JSON.stringify(input),
              });
              setStep('done');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not save preferences');
            } finally {
              setSubmitting(false);
            }
          }}
          submitting={submitting}
        />
      )}

      {step === 'done' && <Done />}
    </div>
  );
}

// ─── One-item-per-card screening step ──────────────────────────────────────

function ScreeningStep({
  instrument,
  stepLabel,
  submitting,
  onComplete,
}: {
  instrument: InstrumentDTO;
  stepLabel: string;
  submitting: boolean;
  onComplete: (answers: number[]) => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => instrument.items.map(() => null));
  const [index, setIndex] = useState(0);

  const item = instrument.items[index]!;
  const total = instrument.items.length;
  const isLast = index === total - 1;
  const current = answers[index];

  function choose(value: number) {
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }

  function next() {
    if (current === null) return;
    if (isLast) {
      if (answers.every((a) => a !== null)) onComplete(answers as number[]);
    } else {
      setIndex((i) => i + 1);
    }
  }

  return (
    <section aria-labelledby="q-title">
      <p className="text-primary-700 dark:text-primary-400 text-sm font-medium">
        {instrument.title} · {stepLabel}
      </p>
      <h1 id="q-title" className="mt-1 text-2xl font-bold tracking-tight">
        {instrument.instructions}
      </h1>

      {/* Progress */}
      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
        <div
          className="bg-primary-600 h-full transition-all"
          style={{ width: `${((index + 1) / total) * 100}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-neutral-500">
        Question {index + 1} of {total}
      </p>

      <div className="mt-6 rounded-xl border border-neutral-200 p-6 dark:border-neutral-800">
        <p className="text-lg font-medium">{item.text}</p>
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">{item.text}</legend>
          {instrument.options.map((opt) => (
            <label
              key={opt.value}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition ${
                current === opt.value
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                  : 'border-neutral-200 hover:border-neutral-300 dark:border-neutral-800'
              }`}
            >
              <input
                type="radio"
                name={`item-${index}`}
                value={opt.value}
                checked={current === opt.value}
                onChange={() => choose(opt.value)}
                className="h-4 w-4"
              />
              {opt.label}
            </label>
          ))}
        </fieldset>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="rounded-md px-4 py-2 text-sm font-medium text-neutral-600 disabled:opacity-40 dark:text-neutral-300"
        >
          Back
        </button>
        <button
          type="button"
          onClick={next}
          disabled={current === null || submitting}
          className="bg-primary-700 hover:bg-primary-800 rounded-md px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
        >
          {isLast ? (submitting ? 'Submitting…' : 'Finish') : 'Next'}
        </button>
      </div>
    </section>
  );
}

// ─── Crisis interstitial (shown when triage flags risk) ────────────────────

function SafetyInterstitial({
  action,
  onContinue,
}: {
  action: SafetyAction;
  onContinue: () => void;
}) {
  return (
    <section className="rounded-xl border-2 border-red-300 bg-red-50 p-6 dark:border-red-800 dark:bg-red-950/40">
      <h1 className="text-2xl font-bold text-red-800 dark:text-red-300">
        We want to make sure you're safe
      </h1>
      <p className="mt-3 text-red-900 dark:text-red-200">{action.message}</p>
      <div className="mt-6">
        <CrisisResources />
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="bg-primary-700 hover:bg-primary-800 mt-6 rounded-md px-6 py-2.5 text-sm font-semibold text-white transition"
      >
        Continue to my results
      </button>
    </section>
  );
}

// ─── Results & explainer ────────────────────────────────────────────────────

function Results({
  results,
  onContinue,
}: {
  results: AssessmentResultDTO[];
  onContinue: () => void;
}) {
  return (
    <section>
      <h1 className="text-2xl font-bold tracking-tight">Your results</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        These are a snapshot, not a diagnosis. They help us point you in a helpful direction.
      </p>
      <div className="mt-6 space-y-4">
        {results.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-neutral-200 p-5 dark:border-neutral-800"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">
                {r.instrument === 'GAD7' ? 'Anxiety (GAD-7)' : 'Depression (PHQ-9)'}
              </h2>
              <span className="text-sm text-neutral-500">
                {r.totalScore} / {r.maxScore}
              </span>
            </div>
            <p className="text-primary-700 dark:text-primary-400 mt-1 text-sm font-medium">
              {bandLabel(r.severityBand)}
            </p>
            <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">
              {r.interpretation}
            </p>
            <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">
              {r.recommendedPath}
            </p>
            {r.safetyAction.level !== 'NONE' && r.safetyAction.message && (
              <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                {r.safetyAction.message}{' '}
                <Link to="/safety" className="underline">
                  Get help now
                </Link>
              </p>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="bg-primary-700 hover:bg-primary-800 mt-6 rounded-md px-6 py-2.5 text-sm font-semibold text-white transition"
      >
        Set your goals
      </button>
    </section>
  );
}

function bandLabel(band: AssessmentResultDTO['severityBand']): string {
  return band
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

// ─── Goals & preferences ────────────────────────────────────────────────────

function PreferencesStep({
  submit,
  submitting,
}: {
  submit: (input: {
    goals: string[];
    preferredModalities: string[];
    preferredTherapistGender: 'NO_PREFERENCE' | 'FEMALE' | 'MALE' | 'NONBINARY';
    city?: string;
    region?: string;
    preferredSessionFormat: 'NO_PREFERENCE' | 'ONLINE' | 'IN_PERSON';
    notes?: string;
  }) => void;
  submitting: boolean;
}) {
  const [goals, setGoals] = useState<string[]>([]);
  const [modalities, setModalities] = useState<string[]>([]);
  const [gender, setGender] = useState<'NO_PREFERENCE' | 'FEMALE' | 'MALE' | 'NONBINARY'>(
    'NO_PREFERENCE',
  );
  const [city, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [sessionFormat, setSessionFormat] = useState<'NO_PREFERENCE' | 'ONLINE' | 'IN_PERSON'>(
    'NO_PREFERENCE',
  );
  const [notes, setNotes] = useState('');
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  // IP-based location (no permission prompt). Public endpoint → plain fetch.
  async function detectLocation() {
    setDetecting(true);
    setDetectError(null);
    try {
      const r = await fetch('/api/geo/ip', { headers: { accept: 'application/json' } });
      const j = await r.json();
      const loc = j?.ok ? j.data.location : null;
      if (!loc || (!loc.city && !loc.region)) {
        setDetectError("Couldn't detect your location — please enter it.");
        return;
      }
      if (loc.city) setCity(loc.city);
      if (loc.region) setRegion(loc.region);
    } catch {
      setDetectError("Couldn't detect your location — please enter it.");
    } finally {
      setDetecting(false);
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold tracking-tight">What would you like to work on?</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        This helps us match you with the right support. You can change it any time.
      </p>

      <CheckGroup
        legend="Your goals"
        options={GOAL_OPTIONS}
        selected={goals}
        onToggle={(v) => toggle(goals, setGoals, v)}
      />
      <CheckGroup
        legend="Approaches you're interested in"
        options={MODALITY_OPTIONS}
        selected={modalities}
        onToggle={(v) => toggle(modalities, setModalities, v)}
      />

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">Therapist gender preference</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(['NO_PREFERENCE', 'FEMALE', 'MALE', 'NONBINARY'] as const).map((g) => (
            <label
              key={g}
              className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${
                gender === g
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                  : 'border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <input
                type="radio"
                name="gender"
                className="sr-only"
                checked={gender === g}
                onChange={() => setGender(g)}
              />
              {g.toLowerCase().replace(/_/g, ' ')}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">Your location</legend>
        <p className="text-xs text-neutral-500">
          Helps us match therapists in your area (and licensed where you live).
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="flex-1 rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
          <input
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="State / region"
            className="w-40 rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
        <button
          type="button"
          onClick={detectLocation}
          disabled={detecting}
          className="text-primary-700 dark:text-primary-400 mt-2 inline-flex items-center gap-1.5 text-sm font-medium hover:underline disabled:opacity-60"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Z" strokeLinejoin="round" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          {detecting ? 'Detecting…' : 'Use my current location'}
        </button>
        {detectError && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">{detectError}</p>
        )}
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">How would you like to meet?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ['NO_PREFERENCE', 'No preference'],
              ['ONLINE', 'Online'],
              ['IN_PERSON', 'In person'],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${
                sessionFormat === value
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                  : 'border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <input
                type="radio"
                name="sessionFormat"
                className="sr-only"
                checked={sessionFormat === value}
                onChange={() => setSessionFormat(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6">
        <label htmlFor="notes" className="text-sm font-medium">
          Anything else? (optional)
        </label>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="focus:border-primary-500 focus:ring-primary-500 mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={() =>
          submit({
            goals,
            preferredModalities: modalities,
            preferredTherapistGender: gender,
            city: city.trim() || undefined,
            region: region.trim() || undefined,
            preferredSessionFormat: sessionFormat,
            notes: notes.trim() || undefined,
          })
        }
        className="bg-primary-700 hover:bg-primary-800 mt-6 rounded-md px-6 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
      >
        {submitting ? 'Saving…' : 'Finish'}
      </button>
    </section>
  );
}

function CheckGroup({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <fieldset className="mt-6">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((opt) => (
          <label
            key={opt}
            className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${
              selected.includes(opt)
                ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                : 'border-neutral-200 dark:border-neutral-800'
            }`}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={selected.includes(opt)}
              onChange={() => onToggle(opt)}
            />
            {opt}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Done() {
  return (
    <section className="text-center">
      <h1 className="text-3xl font-bold tracking-tight">You're all set</h1>
      <p className="mx-auto mt-3 max-w-md text-neutral-600 dark:text-neutral-400">
        Thanks for completing your check-in. Based on your responses and goals, we've put together a
        few therapists who could be a good fit.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          to="/matches"
          className="bg-primary-700 hover:bg-primary-800 rounded-full px-6 py-3 text-sm font-semibold text-white transition"
        >
          See your matches
        </Link>
        <Link
          to="/safety"
          className="rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Crisis resources
        </Link>
      </div>
    </section>
  );
}
