import { useState, type FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';
import {
  AuthError,
  AuthField,
  AuthShell,
  AuthSubmit,
  PasswordInput,
  authInputClass,
} from '../components/AuthShell';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Pick up right where you left off — at your pace."
      below={
        <p className="text-muted-foreground mt-6 text-center text-sm">
          New to izone?{' '}
          <Link
            to="/register"
            className="text-action font-medium underline underline-offset-4 transition hover:opacity-80"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <Helmet>
        <title>Log in · izone</title>
      </Helmet>

      <form onSubmit={onSubmit} className="space-y-5">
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

        <AuthField label="Password" htmlFor="password">
          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
        </AuthField>

        {error && <AuthError>{error}</AuthError>}

        <AuthSubmit submitting={submitting} label="Log in" busyLabel="Logging in…" />
      </form>
    </AuthShell>
  );
}
