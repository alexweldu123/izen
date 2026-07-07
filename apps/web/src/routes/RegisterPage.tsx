import { useState, type FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';

// Version of the informed-consent document the member is agreeing to. Bump this
// whenever the consent copy changes so the captured record stays accurate.
const CONSENT_VERSION = 'v1-2026-06';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!consent) {
      setError('Please accept the informed-consent agreement to continue.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        consent: { documentType: 'INFORMED_CONSENT', version: CONSENT_VERSION, accepted: true },
      });
      navigate('/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Helmet>
        <title>Create your account · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        A few details to get started, then a short check-in.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <Field label="Name" htmlFor="name">
          <input
            id="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          hint="At least 8 characters, with upper, lower, and a number."
        >
          <input
            id="password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>

        <label className="flex items-start gap-3 rounded-lg border border-neutral-200 p-4 text-sm dark:border-neutral-800">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4"
          />
          <span className="text-neutral-700 dark:text-neutral-300">
            I have read and agree to the informed-consent agreement, including how my information is
            used to support my care.{' '}
            <span className="text-neutral-500">(version {CONSENT_VERSION})</span>
          </span>
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary-700 hover:bg-primary-800 w-full rounded-md px-4 py-3 text-sm font-semibold text-white transition disabled:opacity-60"
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-sm text-neutral-600 dark:text-neutral-400">
        Already have an account?{' '}
        <Link to="/login" className="text-primary-700 dark:text-primary-400 underline">
          Log in
        </Link>
      </p>
    </div>
  );
}

const inputClass =
  'w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:border-neutral-700 dark:bg-neutral-900';

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}
