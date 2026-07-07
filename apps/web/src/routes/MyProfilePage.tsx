import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type { MyTherapistProfileDTO, TherapistProfileUpdateInput } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { TherapistProfileForm } from '../components/TherapistProfileForm';

/** Therapist portal: view and edit your own public profile. */
export function MyProfilePage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<MyTherapistProfileDTO | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      setProfile(await authFetch<MyTherapistProfileDTO>('/api/therapist/profile'));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your profile');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  const save = useCallback(
    async (input: TherapistProfileUpdateInput) => {
      setSaveError(null);
      setSaved(false);
      setSaving(true);
      try {
        const updated = await authFetch<MyTherapistProfileDTO>('/api/therapist/profile', {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
        setProfile(updated);
        setSaved(true);
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Could not save your profile');
      } finally {
        setSaving(false);
      }
    },
    [authFetch],
  );

  if (status !== 'authenticated' || profile === null) {
    return loadError ? (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {loadError}
      </p>
    ) : (
      <p className="text-muted-foreground">Loading…</p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Helmet>
        <title>My profile · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">My profile</h1>
      <p className="text-muted-foreground mt-2">
        This is what clients see when they browse therapists and get matched.
      </p>

      {profile.active ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Your profile is <strong>live</strong>
          {profile.acceptingNewClients
            ? ' and accepting new clients'
            : ' but intake is paused'}.{' '}
          <Link to={`/therapists/${profile.slug}`} className="font-medium underline">
            View it as clients see it →
          </Link>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Your profile is <strong>awaiting review</strong> — it isn’t visible to clients yet.
          Completing the details below helps it get approved sooner.
        </div>
      )}

      {saved && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          Profile saved.
        </p>
      )}

      <div className="border-border bg-surface shadow-elevated mt-6 rounded-2xl border p-6">
        <TherapistProfileForm
          initial={profile}
          saving={saving}
          error={saveError}
          submitLabel="Save profile"
          showAcceptingToggle={profile.active}
          onSubmit={save}
        />
      </div>
    </div>
  );
}
