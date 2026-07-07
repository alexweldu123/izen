import { useState, type FormEvent, type ReactNode } from 'react';
import {
  SESSION_FORMATS,
  THERAPIST_MODALITIES,
  THERAPIST_SPECIALTIES,
  type MyTherapistProfileDTO,
  type SessionFormat,
  type TherapistGender,
  type TherapistProfileUpdateInput,
} from '@izone/shared';

export const GENDER_LABEL: Record<TherapistGender, string> = {
  FEMALE: 'Female',
  MALE: 'Male',
  NONBINARY: 'Non-binary',
};

export const FORMAT_LABEL: Record<SessionFormat, string> = {
  ONLINE: 'Online',
  IN_PERSON: 'In person',
};

interface FormState {
  name: string;
  credentials: string;
  title: string;
  gender: TherapistGender;
  yearsExperience: number;
  openSlots: number;
  bio: string;
  specialties: string[];
  modalities: string[];
  languagesText: string;
  city: string;
  region: string;
  country: string;
  sessionFormats: SessionFormat[];
  handlesHighAcuity: boolean;
  acceptingNewClients: boolean;
  photoUrl: string;
  introVideoUrl: string;
}

function stateFromProfile(t: MyTherapistProfileDTO): FormState {
  return {
    name: t.name,
    credentials: t.credentials,
    title: t.title,
    gender: t.gender,
    yearsExperience: t.yearsExperience,
    openSlots: t.openSlots,
    bio: t.bio,
    specialties: t.specialties,
    modalities: t.modalities,
    languagesText: t.languages.join(', '),
    city: t.city ?? '',
    region: t.region ?? '',
    country: t.country ?? '',
    sessionFormats: t.sessionFormats,
    handlesHighAcuity: t.handlesHighAcuity,
    acceptingNewClients: t.acceptingNewClients,
    photoUrl: t.photoUrl ?? '',
    introVideoUrl: t.introVideoUrl ?? '',
  };
}

function patchFromState(f: FormState, includeAccepting: boolean): TherapistProfileUpdateInput {
  return {
    name: f.name.trim(),
    credentials: f.credentials.trim(),
    title: f.title.trim(),
    gender: f.gender,
    yearsExperience: f.yearsExperience,
    openSlots: f.openSlots,
    bio: f.bio.trim(),
    specialties: f.specialties,
    modalities: f.modalities,
    languages: f.languagesText
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean),
    city: f.city.trim() || null,
    region: f.region.trim() || null,
    country: f.country.trim() || null,
    sessionFormats: f.sessionFormats,
    handlesHighAcuity: f.handlesHighAcuity,
    ...(includeAccepting ? { acceptingNewClients: f.acceptingNewClients } : {}),
    photoUrl: f.photoUrl.trim() || null,
    introVideoUrl: f.introVideoUrl.trim() || null,
  };
}

const fieldInput =
  'border-border bg-background focus:border-primary-500 focus:ring-primary-500 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-1';

function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="text-foreground mb-1 block text-sm font-medium">{children}</span>;
}

function TogglePills({
  options,
  selected,
  onChange,
}: {
  options: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  // Keep values that aren't in the standard vocabulary (e.g. hand-seeded ones)
  // visible and removable rather than silently dropping them.
  const all = [...options, ...selected.filter((s) => !options.includes(s))];
  return (
    <div className="flex flex-wrap gap-1.5">
      {all.map((opt) => {
        const on = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((s) => s !== opt) : [...selected, opt])}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              on
                ? 'border-action bg-action/10 text-action'
                : 'border-border text-muted-foreground hover:border-border-strong'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The full therapist-profile edit form, shared by the admin edit dialog and
 * the therapist portal's "My profile" page. `showAcceptingToggle` adds the
 * "accepting new clients" switch (the portal shows it; the admin dialog
 * manages that from its actions menu instead).
 */
export function TherapistProfileForm({
  initial,
  saving,
  error,
  submitLabel = 'Save changes',
  showAcceptingToggle = false,
  onSubmit,
  onCancel,
}: {
  initial: MyTherapistProfileDTO;
  saving: boolean;
  error: string | null;
  submitLabel?: string;
  showAcceptingToggle?: boolean;
  onSubmit: (input: TherapistProfileUpdateInput) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => stateFromProfile(initial));
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit(patchFromState(form, showAcceptingToggle));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <FieldLabel>Name</FieldLabel>
          <input
            required
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            className={fieldInput}
          />
        </label>
        <label className="block">
          <FieldLabel>Credentials</FieldLabel>
          <input
            value={form.credentials}
            onChange={(e) => set('credentials', e.target.value)}
            placeholder="e.g. LCSW, PhD"
            className={fieldInput}
          />
        </label>
      </div>

      <label className="block">
        <FieldLabel>Title</FieldLabel>
        <input
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="e.g. Licensed Clinical Psychologist"
          className={fieldInput}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <FieldLabel>Gender</FieldLabel>
          <select
            value={form.gender}
            onChange={(e) => set('gender', e.target.value as TherapistGender)}
            className={fieldInput}
          >
            {Object.entries(GENDER_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <FieldLabel>Years of experience</FieldLabel>
          <input
            type="number"
            min={0}
            max={80}
            value={form.yearsExperience}
            onChange={(e) => set('yearsExperience', Math.max(0, Number(e.target.value) || 0))}
            className={fieldInput}
          />
        </label>
        <label className="block">
          <FieldLabel>Open slots</FieldLabel>
          <input
            type="number"
            min={0}
            max={99}
            value={form.openSlots}
            onChange={(e) => set('openSlots', Math.max(0, Number(e.target.value) || 0))}
            className={fieldInput}
          />
        </label>
      </div>

      <label className="block">
        <FieldLabel>About</FieldLabel>
        <textarea
          rows={5}
          value={form.bio}
          onChange={(e) => set('bio', e.target.value)}
          placeholder="Background, approach, and who you help best…"
          className={fieldInput}
        />
      </label>

      <div>
        <FieldLabel>Specialties</FieldLabel>
        <TogglePills
          options={THERAPIST_SPECIALTIES}
          selected={form.specialties}
          onChange={(v) => set('specialties', v)}
        />
      </div>

      <div>
        <FieldLabel>Approaches</FieldLabel>
        <TogglePills
          options={THERAPIST_MODALITIES}
          selected={form.modalities}
          onChange={(v) => set('modalities', v)}
        />
      </div>

      <label className="block">
        <FieldLabel>Languages</FieldLabel>
        <input
          value={form.languagesText}
          onChange={(e) => set('languagesText', e.target.value)}
          placeholder="Comma-separated, e.g. English, Amharic"
          className={fieldInput}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <FieldLabel>City</FieldLabel>
          <input
            value={form.city}
            onChange={(e) => set('city', e.target.value)}
            className={fieldInput}
          />
        </label>
        <label className="block">
          <FieldLabel>Region / state</FieldLabel>
          <input
            value={form.region}
            onChange={(e) => set('region', e.target.value)}
            className={fieldInput}
          />
        </label>
        <label className="block">
          <FieldLabel>Country</FieldLabel>
          <input
            value={form.country}
            onChange={(e) => set('country', e.target.value)}
            className={fieldInput}
          />
        </label>
      </div>

      <div>
        <FieldLabel>Session formats</FieldLabel>
        <TogglePills
          options={SESSION_FORMATS}
          selected={form.sessionFormats}
          onChange={(v) => set('sessionFormats', v as SessionFormat[])}
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.handlesHighAcuity}
          onChange={(e) => set('handlesHighAcuity', e.target.checked)}
          className="accent-action h-4 w-4"
        />
        <span>Equipped for higher-acuity (severe-band) cases</span>
      </label>

      {showAcceptingToggle && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.acceptingNewClients}
            onChange={(e) => set('acceptingNewClients', e.target.checked)}
            className="accent-action h-4 w-4"
          />
          <span>Accepting new clients</span>
        </label>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <FieldLabel>Photo URL</FieldLabel>
          <input
            type="url"
            value={form.photoUrl}
            onChange={(e) => set('photoUrl', e.target.value)}
            placeholder="https://…"
            className={fieldInput}
          />
        </label>
        <label className="block">
          <FieldLabel>Intro video URL</FieldLabel>
          <input
            type="url"
            value={form.introVideoUrl}
            onChange={(e) => set('introVideoUrl', e.target.value)}
            placeholder="https://…"
            className={fieldInput}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="border-border text-foreground hover:border-border-strong rounded-full border px-4 py-2 text-sm font-semibold transition"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={form.sessionFormats.length === 0 || saving}
          className="bg-action rounded-full px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
