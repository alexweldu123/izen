interface AvatarProps {
  name: string;
  photoUrl?: string | null;
  className?: string;
}

function initials(name: string): string {
  const parts = name
    .replace(/^(dr\.?|mr\.?|ms\.?|mrs\.?)\s+/i, '')
    .trim()
    .split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

// Therapist avatar: photo when available, otherwise calm teal initials.
export function Avatar({ name, photoUrl, className = 'h-14 w-14' }: AvatarProps) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} bg-primary-100 text-primary-800 dark:bg-primary-900/60 dark:text-primary-200 flex shrink-0 items-center justify-center rounded-full text-base font-semibold`}
    >
      {initials(name)}
    </span>
  );
}
