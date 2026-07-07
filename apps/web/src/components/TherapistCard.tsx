import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { TherapistDTO } from '@izone/shared';
import { Avatar } from './Avatar';

export function SpecialtyChips({ items }: { items: string[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.map((s) => (
        <span
          key={s}
          className="bg-primary-50 text-primary-800 dark:bg-primary-950/50 dark:text-primary-200 rounded-full px-2.5 py-0.5 text-xs font-medium"
        >
          {s}
        </span>
      ))}
    </div>
  );
}

export function AcceptingBadge({ accepting }: { accepting: boolean }) {
  return accepting ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/50 dark:text-green-300">
      Accepting new clients
    </span>
  ) : (
    <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
      Waitlist
    </span>
  );
}

// Presentational therapist card used on the browse list and the matches list.
// `reasons` (why-matched) and an `action` slot are optional.
//
// With no `action`, the whole card is a single clickable link to the profile
// (browse). When an `action` is present (matches has a "Choose" button), the
// card stays a plain container and only the name links — nesting a button or a
// link inside another link would be invalid.
export function TherapistCard({
  therapist,
  reasons,
  action,
}: {
  therapist: TherapistDTO;
  reasons?: string[];
  action?: ReactNode;
}) {
  const profilePath = `/therapists/${therapist.slug}`;
  const nameText = `${therapist.name}${therapist.credentials ? `, ${therapist.credentials}` : ''}`;

  const content = (
    <>
      <div className="flex gap-4">
        <Avatar name={therapist.name} photoUrl={therapist.photoUrl} />
        <div className="min-w-0 flex-1">
          {action ? (
            <Link
              to={profilePath}
              className="hover:text-primary-700 dark:hover:text-primary-400 font-semibold hover:underline"
            >
              {nameText}
            </Link>
          ) : (
            <span className="group-hover:text-primary-700 dark:group-hover:text-primary-400 font-semibold">
              {nameText}
            </span>
          )}
          <p className="text-muted-foreground truncate text-sm">{therapist.title}</p>
          {(therapist.city || therapist.sessionFormats.length > 0) && (
            <p className="text-muted-foreground mt-0.5 text-xs">
              {therapist.city
                ? `${therapist.city}${therapist.region ? `, ${therapist.region}` : ''}`
                : ''}
              {therapist.city && therapist.sessionFormats.length > 0 ? ' · ' : ''}
              {therapist.sessionFormats
                .map((f) => (f === 'ONLINE' ? 'Online' : 'In person'))
                .join(' / ')}
            </p>
          )}
          <div className="mt-1">
            <AcceptingBadge accepting={therapist.acceptingNewClients} />
          </div>
        </div>
      </div>

      <SpecialtyChips items={therapist.specialties} />
      <p className="text-muted-foreground mt-3 line-clamp-3 text-sm">{therapist.bio}</p>

      {reasons && reasons.length > 0 && (
        <ul className="border-border text-foreground mt-3 space-y-1 border-t pt-3 text-sm">
          {reasons.map((r) => (
            <li key={r} className="flex items-start gap-2">
              <span aria-hidden="true" className="text-primary-600 dark:text-primary-400 mt-0.5">
                ✓
              </span>
              {r}
            </li>
          ))}
        </ul>
      )}

      {action && <div className="mt-4 flex-1 content-end">{action}</div>}
    </>
  );

  const baseClass = 'flex h-full flex-col rounded-2xl border border-border bg-surface p-5';

  if (!action) {
    return (
      <Link
        to={profilePath}
        className={`group ${baseClass} hover:border-primary-300 transition hover:shadow-md`}
      >
        {content}
      </Link>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
