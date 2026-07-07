import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router';
import { useAuth } from '../lib/auth';
import { Dashboard } from './Dashboard';

// `/` shows the marketing landing to anonymous visitors and a role-based
// dashboard to logged-in users — the landing is never shown once signed in.
export function HomePage() {
  const { status, user } = useAuth();
  if (status === 'authenticated' && user) return <Dashboard user={user} />;
  return <LandingHome />;
}

const primaryCta = '/register';
const primaryLabel = 'Get started';

function LandingHome() {
  return (
    // Full-bleed: break out of the layout's max-w container to span the viewport.
    <div className="relative left-1/2 -mt-12 w-screen -translate-x-1/2">
      <Helmet>
        <title>izone · Mental health support that meets you where you are</title>
        <meta
          name="description"
          content="Start with a short, private check-in. izone helps you understand how you're doing and connects you with mental-health support that fits your life."
        />
      </Helmet>

      {/* ── Hero (full-bleed band) ───────────────────────────────────── */}
      <section className="border-primary-100 from-primary-50 via-background to-background dark:border-primary-900/40 dark:from-primary-950/50 dark:via-background relative overflow-hidden border-b bg-gradient-to-br">
        <HeroDecor />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          {/* Copy */}
          <div className="animate-fade-up text-center lg:text-left">
            <span className="border-primary-200 bg-surface/70 text-primary-800 shadow-elevated dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-200 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium backdrop-blur">
              <LeafIcon className="h-4 w-4" />
              Mental health care, made human
            </span>
            <h1 className="font-display text-foreground mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Care that meets you{' '}
              <span className="text-action relative whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="bg-primary-200/60 dark:bg-primary-700/40 absolute inset-x-0 bottom-1 -z-10 h-3 rounded"
                />
                where you are
              </span>
            </h1>
            <p className="text-muted-foreground mx-auto mt-5 max-w-xl text-lg text-pretty lg:mx-0">
              Start with a short, private check-in. We'll help you understand how you're doing — and
              connect you with support that fits your life, at your pace.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link
                to={primaryCta}
                className="bg-action text-on-action shadow-elevated inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold transition duration-200 hover:opacity-90 active:scale-[0.98]"
              >
                {primaryLabel}
                <ArrowIcon className="h-4 w-4" />
              </Link>
              <Link
                to="/safety"
                className="border-border-strong bg-surface text-foreground shadow-elevated hover:border-action hover:bg-muted inline-flex items-center gap-2 rounded-full border px-7 py-3.5 text-sm font-semibold transition duration-200 active:scale-[0.98]"
              >
                <LifeBuoyIcon className="text-action h-4 w-4" />
                Get help now
              </Link>
            </div>
            <ul className="text-muted-foreground mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm lg:justify-start">
              {TRUST.map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <CheckIcon className="text-action h-4 w-4" />
                  {t}
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground mx-auto mt-6 max-w-xl text-xs lg:mx-0">
              izone is not an emergency service. If you're in immediate danger, contact your local
              emergency number.
            </p>
          </div>

          {/* Product preview (decorative) */}
          <PreviewCard />
        </div>
      </section>

      {/* ── Content (constrained to a readable width) ────────────────── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Stats strip — floats up over the hero's bottom edge */}
        <section className="relative z-10 -mt-8 grid grid-cols-2 gap-3 sm:-mt-10 sm:grid-cols-4 sm:gap-4">
          {STATS.map((s) => (
            <StatTile key={s.label} value={s.value} label={s.label} />
          ))}
        </section>

        {/* ── How it works ─────────────────────────────────────────────── */}
        <section className="mt-20">
          <SectionHeading
            eyebrow="How it works"
            title="Three calm steps"
            subtitle="No pressure, no jargon — just a clear path from how you feel today to the support that helps."
          />
          <ol className="relative mt-12 grid gap-6 sm:grid-cols-3">
            <div
              aria-hidden="true"
              className="via-border pointer-events-none absolute top-10 left-0 hidden h-px w-full bg-gradient-to-r from-transparent to-transparent sm:block"
            />
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="border-border bg-surface shadow-elevated hover:shadow-elevated-lg relative rounded-2xl border p-6 transition duration-200 hover:-translate-y-1"
              >
                <span className="from-primary-500 to-primary-700 shadow-elevated flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-base font-bold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ── Why izone (bento) ────────────────────────────────────────── */}
        <section className="mt-20">
          <SectionHeading
            eyebrow="Why izone"
            title="Built to feel safe"
            subtitle="Evidence-based, private by default, and always one tap from help."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <FeatureCard key={f.title} feature={f} wide={i === 0 || i === 3} />
            ))}
          </div>
        </section>

        {/* ── Voices (social proof) ───────────────────────────────────── */}
        <section className="mt-20">
          <SectionHeading
            eyebrow="In their words"
            title="Gentle, private, at your pace"
            subtitle="What people tell us matters most: it never feels like a test, and it never rushes you."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <TestimonialCard key={t.name} t={t} />
            ))}
          </div>
        </section>

        {/* ── Safety reassurance ──────────────────────────────────────── */}
        <section className="border-primary-200 from-primary-50 to-accent-50/60 shadow-elevated dark:border-primary-900/50 dark:from-primary-950/40 dark:to-primary-900/20 mt-20 overflow-hidden rounded-[2rem] border bg-gradient-to-br p-8 sm:p-10">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="bg-surface text-action shadow-elevated flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                <ShieldHeartIcon className="h-6 w-6" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight">
                  You're never on your own
                </h2>
                <p className="text-muted-foreground mt-1 max-w-xl text-sm">
                  Crisis support is reachable from every screen. If your check-in suggests you need
                  immediate help, we'll surface it right away.
                </p>
              </div>
            </div>
            <Link
              to="/safety"
              className="bg-action text-on-action shadow-elevated inline-flex shrink-0 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition duration-200 hover:opacity-90 active:scale-[0.98]"
            >
              See crisis resources
            </Link>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────────── */}
        <section className="mt-20">
          <SectionHeading
            eyebrow="Questions"
            title="Good to know"
            subtitle="Short, honest answers — no fine print."
          />
          <div className="mx-auto mt-12 max-w-3xl space-y-3">
            {FAQS.map((f) => (
              <FaqItem key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </section>
      </div>

      {/* ── Final CTA (full-bleed band) ─────────────────────────────── */}
      <section className="from-primary-700 to-primary-900 relative mt-20 overflow-hidden bg-gradient-to-br">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="bg-primary-400/20 absolute -top-16 -right-10 h-72 w-72 rounded-full blur-3xl" />
          <div className="bg-primary-300/10 absolute -bottom-24 -left-10 h-72 w-72 rounded-full blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-3xl px-6 py-16 text-center sm:py-20">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Ready when you are
          </h2>
          <p className="text-primary-50/90 mx-auto mt-3 max-w-xl">
            The check-in takes a few minutes and is completely private. You can stop any time.
          </p>
          <Link
            to={primaryCta}
            className="text-primary-800 shadow-elevated hover:bg-primary-50 mt-8 inline-flex items-center gap-2 rounded-full bg-white px-8 py-3.5 text-sm font-semibold transition duration-200 active:scale-[0.98]"
          >
            {primaryLabel}
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

// ─── Content ────────────────────────────────────────────────────────────────

const TRUST = ['Private & encrypted', 'Validated GAD-7 & PHQ-9', 'Free to start'];

const STATS = [
  { value: '2 min', label: 'Average check-in' },
  { value: '100%', label: 'Private by default' },
  { value: '24/7', label: 'Crisis resources' },
  { value: 'Free', label: 'To get started' },
];

const STEPS = [
  {
    title: 'Take a private check-in',
    body: 'Answer a few gentle questions (the GAD-7 and PHQ-9) so we understand how you’ve been feeling lately.',
  },
  {
    title: 'See where you stand',
    body: 'Get a plain-language summary — never a diagnosis — and a recommended next step that fits.',
  },
  {
    title: 'Connect on your terms',
    body: 'Set your goals and preferences, and move toward the support that’s right for you.',
  },
];

type Feature = { title: string; body: string; icon: React.ReactNode };

const FEATURES: Feature[] = [
  {
    title: 'Private by default',
    body: 'Your responses are yours. Nothing is shared without your say-so, and everything is encrypted.',
    icon: <LockIcon className="h-6 w-6" />,
  },
  {
    title: 'Evidence-based screening',
    body: 'Standard, clinically recognized measures (GAD-7 and PHQ-9), scored carefully.',
    icon: <ClipboardIcon className="h-6 w-6" />,
  },
  {
    title: 'Always-on crisis support',
    body: 'A “Get help now” button on every screen, with resources a tap away.',
    icon: <LifeBuoyIcon className="h-6 w-6" />,
  },
  {
    title: 'Care that fits your goals',
    body: 'Tell us what matters to you, and we tailor the path around it — at a pace that feels right.',
    icon: <CompassIcon className="h-6 w-6" />,
  },
];

// PLACEHOLDER testimonials — replace with real, consented quotes before launch.
// Deliberately modest: experience of the product only, no clinical-outcome
// claims (those need clinician + legal sign-off for a health product).
type Testimonial = { quote: string; name: string; context: string };

const TESTIMONIALS: Testimonial[] = [
  {
    quote: 'The check-in felt like someone gently asking how I was — not like filling in a form.',
    name: 'Sara M.',
    context: 'Member',
  },
  {
    quote: 'I liked that nothing was shared until I said so. It made being honest a lot easier.',
    name: 'Daniel K.',
    context: 'Member',
  },
  {
    quote: 'Knowing “Get help now” is on every screen made the whole thing feel safer to try.',
    name: 'Hanna T.',
    context: 'Member',
  },
];

const FAQS = [
  {
    q: 'Is izone therapy?',
    a: 'No. izone starts with a short, validated check-in and helps you find support that fits — including connecting with a therapist. The check-in summary is plain language, never a diagnosis.',
  },
  {
    q: 'Is my information private?',
    a: 'Yes. Your responses are encrypted and nothing is shared without your explicit say-so. You stay in control of who sees what, always.',
  },
  {
    q: 'How much does it cost?',
    a: 'The check-in is free, and creating an account is free. If you go on to book sessions with a therapist, pricing is shown clearly before you commit to anything.',
  },
  {
    q: 'What are the GAD-7 and PHQ-9?',
    a: 'They are short, clinically validated questionnaires used worldwide to understand anxiety (GAD-7) and low mood (PHQ-9). Each takes about a minute, and your results are explained in plain language.',
  },
  {
    q: 'What if I need help right away?',
    a: 'izone is not an emergency service. If you are in immediate danger, contact your local emergency number. The “Get help now” button on every screen lists crisis resources you can reach right now.',
  },
];

// ─── Presentational helpers ───────────────────────────────────────────────────

function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-800/60 dark:bg-primary-950/40 dark:text-primary-300 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide uppercase">
        <span className="bg-action h-1.5 w-1.5 rounded-full" />
        {eyebrow}
      </span>
      <h2 className="font-display mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      <p className="text-muted-foreground mt-3 text-pretty">{subtitle}</p>
    </div>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-border bg-surface shadow-elevated rounded-2xl border p-4 text-center sm:p-5">
      <p className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl">{value}</p>
      <p className="text-muted-foreground mt-1 text-xs sm:text-sm">{label}</p>
    </div>
  );
}

function FeatureCard({ feature, wide }: { feature: Feature; wide: boolean }) {
  return (
    <div
      className={`group border-border bg-surface shadow-elevated hover:shadow-elevated-lg relative overflow-hidden rounded-2xl border p-6 transition duration-200 hover:-translate-y-1 ${
        wide ? 'sm:col-span-2' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="bg-primary-100/60 dark:bg-primary-800/30 pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full opacity-0 blur-2xl transition duration-300 group-hover:opacity-100"
      />
      <span className="from-primary-100 to-primary-50 text-primary-700 ring-primary-200/60 dark:from-primary-900/60 dark:to-primary-950/40 dark:text-primary-200 dark:ring-primary-800/60 relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ring-1">
        {feature.icon}
      </span>
      <h3 className="relative mt-4 text-lg font-semibold">{feature.title}</h3>
      <p className="text-muted-foreground relative mt-1.5 text-sm">{feature.body}</p>
    </div>
  );
}

function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className="border-border bg-surface shadow-elevated flex flex-col rounded-2xl border p-6">
      <QuoteIcon className="text-primary-300 dark:text-primary-700 h-7 w-7" />
      <blockquote className="text-foreground mt-3 flex-1 text-sm leading-relaxed">
        {t.quote}
      </blockquote>
      <figcaption className="mt-5 flex items-center gap-3">
        <span className="bg-primary-100 text-primary-700 dark:bg-primary-900/60 dark:text-primary-200 flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold">
          {t.name.charAt(0)}
        </span>
        <div className="leading-tight">
          <p className="text-foreground text-sm font-semibold">{t.name}</p>
          <p className="text-muted-foreground text-xs">{t.context}</p>
        </div>
      </figcaption>
    </figure>
  );
}

// Native <details> accordion — keyboard/screen-reader friendly with zero JS.
function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <details className="group border-border bg-surface shadow-elevated open:border-primary-200 dark:open:border-primary-800/60 rounded-2xl border transition">
      <summary className="text-foreground flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-6 py-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {q}
        <ChevronIcon className="text-muted-foreground h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <p className="text-muted-foreground px-6 pb-5 text-sm leading-relaxed">{a}</p>
    </details>
  );
}

function HeroDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="bg-primary-200/40 dark:bg-primary-700/20 absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl" />
      <div className="bg-accent-200/30 dark:bg-primary-800/25 absolute top-8 -right-16 h-72 w-72 rounded-full blur-3xl" />
      <div
        className="absolute inset-0 opacity-60 dark:opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, var(--color-border) 1px, transparent 0)',
          backgroundSize: '24px 24px',
          maskImage: 'radial-gradient(ellipse 75% 60% at 50% 35%, #000 30%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 60% at 50% 35%, #000 30%, transparent 75%)',
        }}
      />
    </div>
  );
}

// A stylised "today's check-in" card. Purely decorative, hidden from a11y tree.
function PreviewCard() {
  return (
    <div
      aria-hidden="true"
      className="animate-fade-up relative mx-auto w-full max-w-sm [animation-delay:120ms]"
    >
      <div className="from-primary-200/40 to-accent-200/30 dark:from-primary-800/30 dark:to-primary-900/20 pointer-events-none absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-br blur-2xl" />
      <div className="border-border bg-surface/80 shadow-elevated-lg rounded-3xl border p-5 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="bg-primary-100 text-primary-700 dark:bg-primary-900/60 dark:text-primary-200 flex h-10 w-10 items-center justify-center rounded-full">
            <LeafIcon className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="text-foreground text-sm font-semibold">Your space</p>
            <p className="text-muted-foreground text-xs">Today's check-in</p>
          </div>
          <span className="bg-muted text-muted-foreground ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
            <span className="bg-action h-1.5 w-1.5 rounded-full" />
            On track
          </span>
        </div>

        <p className="text-foreground mt-5 text-sm font-medium">How are you feeling today?</p>
        <div className="mt-3 flex items-center justify-between">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={
                i === 3
                  ? 'bg-action ring-action/30 h-9 w-9 rounded-full ring-2'
                  : 'border-border-strong h-9 w-9 rounded-full border'
              }
            />
          ))}
        </div>

        <div className="bg-muted mt-5 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-foreground font-medium">This week</span>
            <span className="text-muted-foreground">steadier than last</span>
          </div>
          <Sparkline className="text-action mt-2 h-12 w-full" />
        </div>

        <div className="bg-action text-on-action mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold">
          Continue check-in
          <ArrowIcon className="h-4 w-4" />
        </div>
      </div>
    </div>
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

function Sparkline({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 48"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M2 34 C 24 34, 30 18, 52 20 S 92 36, 116 28 S 162 8, 198 14"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 34 C 24 34, 30 18, 52 20 S 92 36, 116 28 S 162 8, 198 14 L 198 48 L 2 48 Z"
        fill="currentColor"
        opacity="0.1"
      />
    </svg>
  );
}

function QuoteIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6.5 11c-.3 0-.6 0-.9.1.4-1.6 1.5-2.9 3-3.6a.75.75 0 0 0-.6-1.4C5.4 7.2 3.75 9.9 3.75 13v1.25A3.25 3.25 0 0 0 7 17.5h.25a3.25 3.25 0 0 0 0-6.5H6.5Zm10 0c-.3 0-.6 0-.9.1.4-1.6 1.5-2.9 3-3.6a.75.75 0 0 0-.6-1.4c-2.6 1.1-4.25 3.8-4.25 6.9v1.25a3.25 3.25 0 0 0 3.25 3.25h.25a3.25 3.25 0 0 0 0-6.5h-.75Z" />
    </svg>
  );
}

function ChevronIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function CheckIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ArrowIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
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
function ClipboardIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4h6v3H9zM9 13l2 2 4-4" />
    </svg>
  );
}
function LifeBuoyIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4" />
    </svg>
  );
}
function CompassIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5 13 13l-4.5 2.5L11 11z" />
    </svg>
  );
}
function ShieldHeartIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />
      <path d="M12 13.5c-1.3-1.2-3-2-3-3.4a1.6 1.6 0 0 1 3-.7 1.6 1.6 0 0 1 3 .7c0 1.4-1.7 2.2-3 3.4Z" />
    </svg>
  );
}
