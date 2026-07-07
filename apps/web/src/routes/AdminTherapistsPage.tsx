import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import type {
  AdminTherapistDTO,
  AdminTherapistsDTO,
  AdminTherapistUpdateInput,
} from '@izone/shared';
import { useAuth } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import {
  FORMAT_LABEL,
  GENDER_LABEL,
  TherapistProfileForm,
} from '../components/TherapistProfileForm';
import { formatDateTime } from '../lib/datetime';

// ─── Stats ──────────────────────────────────────────────────────────────────

function StatCards({ stats }: { stats: AdminTherapistsDTO['stats'] }) {
  const cards = [
    {
      label: 'Total therapists',
      value: stats.total,
      hint: 'All profiles, listed or not',
      accent: 'text-primary-700 dark:text-primary-300',
    },
    {
      label: 'Pending review',
      value: stats.pendingReview,
      hint: 'Signed up, awaiting approval',
      accent: 'text-amber-600 dark:text-amber-300',
    },
    {
      label: 'Live',
      value: stats.live,
      hint: 'Visible in browse & matching',
      accent: 'text-emerald-600 dark:text-emerald-300',
    },
    {
      label: 'Accepting clients',
      value: stats.accepting,
      hint: 'Live and open to new clients',
      accent: 'text-teal-600 dark:text-teal-300',
    },
  ];
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <div
          key={c.label}
          className="border-border bg-surface shadow-elevated rounded-2xl border p-5"
        >
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {c.label}
          </p>
          <p className={`mt-2 text-3xl font-bold tabular-nums ${c.accent}`}>{c.value}</p>
          <p className="text-muted-foreground mt-1 text-xs">{c.hint}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Small display helpers ──────────────────────────────────────────────────

function ChipGroup({ label, values }: { label: string; values: string[] }) {
  if (values.length === 0) return null;
  return (
    <div>
      <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span
            key={v}
            className="bg-muted text-foreground rounded-full px-2.5 py-0.5 text-xs font-medium"
          >
            {v}
          </span>
        ))}
      </div>
    </div>
  );
}

function locationLine(t: AdminTherapistDTO): string | null {
  const parts = [t.city, t.region, t.country].filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

// ─── Actions dropdown ───────────────────────────────────────────────────────

function ActionsMenu({
  t,
  busy,
  onUpdate,
  onEdit,
}: {
  t: AdminTherapistDTO;
  busy: boolean;
  onUpdate: (id: string, input: AdminTherapistUpdateInput) => void;
  onEdit: (t: AdminTherapistDTO) => void;
}) {
  const [open, setOpen] = useState(false);
  const item =
    'block w-full px-4 py-2 text-left text-sm transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50';

  function run(input: AdminTherapistUpdateInput) {
    setOpen(false);
    onUpdate(t.id, input);
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={`Actions for ${t.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        className="border-border text-muted-foreground hover:border-border-strong hover:text-foreground rounded-full border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50"
      >
        {busy ? '…' : '⋯'}
      </button>
      {open && (
        <>
          {/* Invisible backdrop — clicking anywhere else closes the menu. */}
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div
            role="menu"
            className="border-border bg-surface shadow-elevated absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border py-1"
          >
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                onEdit(t);
              }}
            >
              Edit profile
            </button>
            {t.active ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => run({ acceptingNewClients: !t.acceptingNewClients })}
                >
                  {t.acceptingNewClients ? 'Pause intake' : 'Resume intake'}
                </button>
                <Link
                  to={`/therapists/${t.slug}`}
                  role="menuitem"
                  className={item}
                  onClick={() => setOpen(false)}
                >
                  View public profile
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className={`${item} text-red-700 dark:text-red-300`}
                  onClick={() => run({ active: false, acceptingNewClients: false })}
                >
                  Unlist
                </button>
              </>
            ) : (
              <button
                type="button"
                role="menuitem"
                className={`${item} text-emerald-700 dark:text-emerald-300`}
                onClick={() => run({ active: true, acceptingNewClients: true })}
              >
                Approve
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Edit dialog ────────────────────────────────────────────────────────────

function EditDialog({
  therapist,
  saving,
  error,
  onSave,
  onClose,
}: {
  therapist: AdminTherapistDTO;
  saving: boolean;
  error: string | null;
  onSave: (input: AdminTherapistUpdateInput) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${therapist.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="border-border bg-surface shadow-elevated w-full max-w-2xl rounded-2xl border">
        <div className="border-border flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">Edit therapist profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-muted-foreground hover:text-foreground rounded-full px-2 py-1 text-xl leading-none transition"
          >
            ×
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-6 py-5">
          <TherapistProfileForm
            initial={therapist}
            saving={saving}
            error={error}
            onSubmit={onSave}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Therapist card ─────────────────────────────────────────────────────────

function TherapistCard({
  t,
  busy,
  onUpdate,
  onEdit,
}: {
  t: AdminTherapistDTO;
  busy: boolean;
  onUpdate: (id: string, input: AdminTherapistUpdateInput) => void;
  onEdit: (t: AdminTherapistDTO) => void;
}) {
  const location = locationLine(t);
  const meta = [
    GENDER_LABEL[t.gender],
    t.yearsExperience > 0 ? `${t.yearsExperience} yrs experience` : null,
    location,
    `${t.clientCount} client${t.clientCount === 1 ? '' : 's'}`,
    `Joined ${formatDateTime(t.createdAt)}`,
  ].filter(Boolean);

  return (
    <article className="border-border bg-surface shadow-elevated rounded-2xl border p-5">
      <div className="flex items-start gap-4">
        <Avatar name={t.name} photoUrl={t.photoUrl} className="h-12 w-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {t.active ? (
              <Link
                to={`/therapists/${t.slug}`}
                className="text-primary-700 dark:text-primary-400 truncate text-base font-semibold hover:underline"
              >
                {t.name}
              </Link>
            ) : (
              <span className="truncate text-base font-semibold">{t.name}</span>
            )}
            {t.credentials && (
              <span className="text-muted-foreground text-sm">{t.credentials}</span>
            )}
            {t.active ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                Live
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                Pending review
              </span>
            )}
            {t.active && !t.acceptingNewClients && (
              <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-0.5 text-xs font-medium">
                Not accepting
              </span>
            )}
            {t.handlesHighAcuity && (
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
                High acuity
              </span>
            )}
          </div>
          {t.title && <p className="text-muted-foreground mt-0.5 truncate text-sm">{t.title}</p>}
          <p className="text-muted-foreground mt-0.5 text-xs">
            {t.email ?? 'No login account'} · {meta.join(' · ')}
          </p>
        </div>
        <ActionsMenu t={t} busy={busy} onUpdate={onUpdate} onEdit={onEdit} />
      </div>

      {t.bio && <p className="text-foreground mt-4 text-sm whitespace-pre-line">{t.bio}</p>}

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ChipGroup label="Specialties" values={t.specialties} />
        <ChipGroup label="Approaches" values={t.modalities} />
        <ChipGroup label="Languages" values={t.languages} />
        <ChipGroup label="Formats" values={t.sessionFormats.map((f) => FORMAT_LABEL[f])} />
      </div>
    </article>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

export function AdminTherapistsPage() {
  const { status, authFetch } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminTherapistsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminTherapistDTO | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await authFetch<AdminTherapistsDTO>('/api/admin/therapists'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load therapists');
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
    if (status === 'authenticated') void load();
  }, [status, navigate, load]);

  const update = useCallback(
    async (id: string, input: AdminTherapistUpdateInput) => {
      setError(null);
      setBusyId(id);
      try {
        await authFetch<AdminTherapistDTO>(`/api/admin/therapists/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
        await load(); // refresh the roster + stats together
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Update failed');
      } finally {
        setBusyId(null);
      }
    },
    [authFetch, load],
  );

  const saveEdit = useCallback(
    async (input: AdminTherapistUpdateInput) => {
      if (!editing) return;
      setSaveError(null);
      setSaving(true);
      try {
        await authFetch<AdminTherapistDTO>(`/api/admin/therapists/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
        setEditing(null);
        await load();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Update failed');
      } finally {
        setSaving(false);
      }
    },
    [authFetch, editing, load],
  );

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.therapists;
    return data.therapists.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.email ?? '').toLowerCase().includes(q) ||
        t.specialties.some((s) => s.toLowerCase().includes(q)) ||
        t.languages.some((l) => l.toLowerCase().includes(q)) ||
        (locationLine(t) ?? '').toLowerCase().includes(q),
    );
  }, [data, query]);

  if (status !== 'authenticated' || data === null) {
    return error ? (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    ) : (
      <p className="text-muted-foreground">Loading…</p>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Helmet>
        <title>Therapists · Admin · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Therapists</h1>
      <p className="text-muted-foreground mt-2">
        Review new signups, edit profiles, and control who appears in client browse & matching.
      </p>

      <StatCards stats={data.stats} />

      <div className="mt-8 flex items-center justify-between gap-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, email, specialty, language, or location…"
          className="border-border bg-surface focus:border-primary-500 focus:ring-primary-500 w-full max-w-sm rounded-full border px-4 py-2 text-sm outline-none focus:ring-1"
        />
        <span className="text-muted-foreground shrink-0 text-sm">
          {filtered.length} of {data.therapists.length}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="mt-4 space-y-4">
        {filtered.map((t) => (
          <TherapistCard
            key={t.id}
            t={t}
            busy={busyId === t.id}
            onUpdate={update}
            onEdit={(th) => {
              setSaveError(null);
              setEditing(th);
            }}
          />
        ))}
        {filtered.length === 0 && (
          <p className="text-muted-foreground border-border bg-surface rounded-2xl border p-10 text-center">
            {data.therapists.length === 0
              ? 'No therapist profiles yet.'
              : 'No therapists for that search.'}
          </p>
        )}
      </div>

      {editing && (
        <EditDialog
          // Remount the form when switching therapists so state resets.
          key={editing.id}
          therapist={editing}
          saving={saving}
          error={saveError}
          onSave={saveEdit}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
