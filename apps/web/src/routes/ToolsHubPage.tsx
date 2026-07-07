import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';

const TOOLS = [
  {
    to: '/tools/mood',
    title: 'Mood check-in',
    body: 'A 15-second check-in on how you’re feeling. Private to you.',
  },
  {
    to: '/tools/journal',
    title: 'Journal',
    body: 'Guided prompts or free writing. Encrypted and private unless you share it.',
  },
  {
    to: '/tools/exercises',
    title: 'Exercises',
    body: 'Short CBT, breathing, grounding, and mindfulness practices.',
  },
  {
    to: '/tools/assigned',
    title: 'Assigned to you',
    body: 'Work your therapist has suggested, in one place.',
  },
  {
    to: '/tools/goals',
    title: 'Care goals',
    body: 'Treatment goals you’ve set with your therapist and your progress on them.',
  },
];

export function ToolsHubPage() {
  const { status } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (status === 'anonymous') navigate('/login');
  }, [status, navigate]);

  return (
    <>
      <Helmet>
        <title>Tools · izone</title>
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">Self-guided tools</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Small things you can do between sessions, at your own pace. Nothing here tracks streaks.
      </p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className="hover:border-primary-300 rounded-2xl border border-neutral-200 bg-white p-6 transition hover:shadow-md dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h2 className="font-semibold">{t.title}</h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{t.body}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
