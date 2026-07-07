import { useState, type ReactNode } from 'react';

// Shared visual shell for the auth screens (login / register): soft gradient
// glow, brand tile, display-serif heading, and a glass card for the form.
// Keeps the two pages pixel-consistent without duplicating the styling.

export const authInputClass =
  'w-full rounded-xl border border-border-strong bg-background px-3.5 py-2.5 text-sm transition outline-none placeholder:text-muted-foreground/60 focus:border-action focus:ring-2 focus:ring-action/30';

export function AuthShell({
  title,
  subtitle,
  children,
  below,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  below: ReactNode;
}) {
  return (
    <div className="relative mx-auto max-w-md">
      {/* Soft decorative glow behind the card (matches the landing hero) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-primary-200/40 dark:bg-primary-700/20 absolute -top-20 -left-24 h-64 w-64 rounded-full blur-3xl" />
        <div className="bg-accent-200/30 dark:bg-primary-800/25 absolute top-24 -right-24 h-64 w-64 rounded-full blur-3xl" />
      </div>

      <div className="animate-fade-up">
        {/* Brand moment */}
        <div className="text-center">
          <span className="bg-primary-100 text-primary-700 shadow-elevated dark:bg-primary-900/60 dark:text-primary-200 mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
            <LeafIcon className="h-6 w-6" />
          </span>
          <h1 className="font-display mt-5 text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground mt-2 text-sm">{subtitle}</p>
        </div>

        {/* Card */}
        <div className="border-border bg-surface/80 shadow-elevated-lg mt-8 rounded-3xl border p-6 backdrop-blur sm:p-8">
          {children}
        </div>

        {below}

        <p className="text-muted-foreground mt-4 flex items-center justify-center gap-1.5 text-xs">
          <LockIcon className="h-3.5 w-3.5" />
          Private &amp; encrypted — your data stays yours.
        </p>
      </div>
    </div>
  );
}

export function AuthField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-foreground mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-muted-foreground mt-1.5 text-xs">{hint}</p>}
    </div>
  );
}

// Password input with a show/hide toggle (44px touch target on the toggle).
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        required
        autoComplete={autoComplete}
        placeholder="••••••••"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${authInputClass} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        title={show ? 'Hide password' : 'Show password'}
        className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-xl transition"
      >
        {show ? <EyeOffIcon className="h-4.5 w-4.5" /> : <EyeIcon className="h-4.5 w-4.5" />}
      </button>
    </div>
  );
}

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
    >
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      {children}
    </div>
  );
}

export function AuthSubmit({
  submitting,
  label,
  busyLabel,
}: {
  submitting: boolean;
  label: string;
  busyLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className="bg-action text-on-action shadow-elevated flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold transition hover:opacity-90 active:scale-[0.99] disabled:cursor-default disabled:opacity-60"
    >
      {submitting && <Spinner className="h-4 w-4" />}
      {submitting ? busyLabel : label}
    </button>
  );
}

// ─── Icons (inline, dependency-free, decorative) ─────────────────────────────

type IconProps = { className?: string };
const base = (className?: string) => ({
  className,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

function LeafIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 16-9 0 11-4 15-9 15Z" />
      <path d="M9 17c1-4 3-6 7-7" />
    </svg>
  );
}

function LockIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <rect x="4" y="11" width="16" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function EyeIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M4 4l16 16" />
      <path d="M10.6 6c.5-.1.9-.1 1.4-.1 6 0 9.5 6.1 9.5 6.1a17 17 0 0 1-2.7 3.4M6.6 6.8A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4.1-1" />
      <path d="M9.9 10a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

function AlertIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5h.01" />
    </svg>
  );
}

function Spinner({ className }: IconProps) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
