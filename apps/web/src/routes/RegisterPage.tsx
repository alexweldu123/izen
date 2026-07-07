import { useState, type FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { AccountType, TherapistGender } from '@izone/shared';
import { useAuth } from '../lib/auth';
import {
  AuthError,
  AuthField,
  AuthShell,
  AuthSubmit,
  PasswordInput,
  authInputClass,
} from '../components/AuthShell';

// Version of the informed-consent document the member is agreeing to. Bump this
// whenever the consent copy changes so the captured record stays accurate.
const CONSENT_VERSION = 'v1-2026-06';

const ACCOUNT_TYPES: Array<{ value: AccountType; label: string; hint: string }> = [
  { value: 'MEMBER', label: 'Client', hint: 'I’m looking for support' },
  { value: 'THERAPIST', label: 'Therapist', hint: 'I provide care' },
];

const GENDER_OPTIONS: Array<{ value: TherapistGender; label: string }> = [
  { value: 'FEMALE', label: 'Female' },
  { value: 'MALE', label: 'Male' },
  { value: 'NONBINARY', label: 'Non-binary' },
];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState<AccountType>('MEMBER');
  const [gender, setGender] = useState<TherapistGender | ''>('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isTherapist = accountType === 'THERAPIST';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!consent) {
      setError('Please accept the informed-consent agreement to continue.');
      return;
    }
    if (isTherapist && !gender) {
      setError('Please select a gender for your therapist profile.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        accountType,
        ...(isTherapist && gender ? { gender } : {}),
        consent: { documentType: 'INFORMED_CONSENT', version: CONSENT_VERSION, accepted: true },
      });
      // Members start with the intake check-in; therapists land on their portal.
      navigate(isTherapist ? '/' : '/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle={
        isTherapist
          ? 'Set up your therapist account — your profile goes live after review.'
          : 'A few details to get started, then a short check-in.'
      }
      below={
        <p className="text-muted-foreground mt-6 text-center text-sm">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-action font-medium underline underline-offset-4 transition hover:opacity-80"
          >
            Log in
          </Link>
        </p>
      }
    >
      <Helmet>
        <title>Create your account · izone</title>
      </Helmet>

      <form onSubmit={onSubmit} className="space-y-5">
        <fieldset>
          <legend className="text-foreground mb-2 text-sm font-medium">
            I’m creating an account as a…
          </legend>
          <div className="grid grid-cols-2 gap-3" role="radiogroup">
            {ACCOUNT_TYPES.map((t) => {
              const selected = accountType === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAccountType(t.value)}
                  className={`rounded-xl border p-4 text-left transition ${
                    selected
                      ? 'border-action bg-action/5 ring-action ring-1'
                      : 'border-border bg-background hover:border-border-strong'
                  }`}
                >
                  <span className="text-foreground block text-sm font-medium">{t.label}</span>
                  <span className="text-muted-foreground block text-xs">{t.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <AuthField label="Name" htmlFor="name">
          <input
            id="name"
            type="text"
            required
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={authInputClass}
          />
        </AuthField>
        <AuthField label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={authInputClass}
          />
        </AuthField>
        <AuthField
          label="Password"
          htmlFor="password"
          hint="At least 8 characters, with upper, lower, and a number."
        >
          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
          />
        </AuthField>

        {isTherapist && (
          <AuthField
            label="Gender"
            htmlFor="gender"
            hint="Shown on your profile and used for clients’ therapist preferences."
          >
            <select
              id="gender"
              required
              value={gender}
              onChange={(e) => setGender(e.target.value as TherapistGender)}
              className={authInputClass}
            >
              <option value="" disabled>
                Select…
              </option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </AuthField>
        )}

        <label className="border-border bg-background hover:border-border-strong flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm transition">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="accent-action mt-0.5 h-4 w-4 shrink-0 cursor-pointer"
          />
          <span className="text-foreground">
            I have read and agree to the informed-consent agreement, including how my information is
            used to support my care.{' '}
            <span className="text-muted-foreground">(version {CONSENT_VERSION})</span>
          </span>
        </label>

        {error && <AuthError>{error}</AuthError>}

        <AuthSubmit submitting={submitting} label="Create account" busyLabel="Creating account…" />
      </form>
    </AuthShell>
  );
}
