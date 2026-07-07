import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router';
import { JOURNAL_PROMPTS, type ConversationThreadDTO, type ExerciseDTO } from '@izone/shared';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/datetime';

export function ConversationPage() {
  const { id } = useParams();
  const { status, authFetch } = useAuth();
  const [thread, setThread] = useState<ConversationThreadDTO | null>(null);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await authFetch<ConversationThreadDTO>(`/api/conversations/${id}`);
      setThread(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load conversation');
    }
  }, [authFetch, id]);

  // Load on mount, then poll for new messages (no websockets in this stack).
  useEffect(() => {
    if (status !== 'authenticated') return;
    void load();
    const timer = setInterval(() => void load(), 12_000);
    return () => clearInterval(timer);
  }, [status, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError(null);
    try {
      await authFetch(`/api/conversations/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: body.trim() }),
      });
      setBody('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message');
    } finally {
      setSending(false);
    }
  }

  if (status !== 'authenticated' || !thread) {
    return <p className="text-neutral-500">Loading conversation…</p>;
  }

  const { conversation, viewerRole, messages, attachmentsPolicy } = thread;

  return (
    <div className="flex max-w-2xl flex-col" style={{ minHeight: '70vh' }}>
      <Helmet>
        <title>{conversation.counterpartName} · Messages · izone</title>
      </Helmet>

      <header className="flex items-center justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
        <div>
          <Link
            to="/messages"
            className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
          >
            ← Messages
          </Link>
          <h1 className="mt-1 text-xl font-bold">{conversation.counterpartName}</h1>
        </div>
        {viewerRole === 'MEMBER' && (
          <Link
            to={`/therapists/${conversation.therapist.slug}`}
            className="text-primary-700 dark:text-primary-400 text-sm hover:underline"
          >
            View profile
          </Link>
        )}
      </header>

      <p className="bg-primary-50 dark:bg-primary-950/30 mt-3 rounded-md p-3 text-xs text-neutral-600 dark:text-neutral-400">
        {conversation.responseExpectation}
      </p>

      {viewerRole === 'THERAPIST' && <AssignWork memberId={conversation.memberId} />}

      <div className="mt-4 flex-1 space-y-3">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">
            No messages yet. Say hello to start the conversation.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.senderRole === viewerRole;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                    mine
                      ? 'bg-primary-600 text-white'
                      : 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p
                    className={`mt-1 text-[10px] ${mine ? 'text-primary-100' : 'text-neutral-500'}`}
                  >
                    {formatDateTime(m.createdAt)}
                    {mine && m.readAt ? ' · Read' : ''}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <form
        onSubmit={send}
        className="sticky bottom-0 mt-4 border-t border-neutral-200 bg-white pt-3 dark:border-neutral-800 dark:bg-neutral-950"
        data-thread-composer
      >
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) void send(e);
          }}
          rows={2}
          placeholder="Write a message…"
          className="focus:border-primary-500 focus:ring-primary-500 w-full resize-none rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 dark:border-neutral-700 dark:bg-neutral-900"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] text-neutral-400">{attachmentsPolicy}</span>
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="bg-primary-700 hover:bg-primary-800 shrink-0 rounded-full px-5 py-2 text-sm font-semibold text-white transition disabled:opacity-60"
          >
            {sending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}

// Therapist-only: assign an exercise or journal prompt to this member, from the
// thread (the natural place they already have the member in context).
function AssignWork({ memberId }: { memberId: string }) {
  const { authFetch } = useAuth();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'EXERCISE' | 'JOURNAL_PROMPT'>('EXERCISE');
  const [exerciseList, setExerciseList] = useState<ExerciseDTO[]>([]);
  const [exerciseId, setExerciseId] = useState('');
  const [prompt, setPrompt] = useState<string>(JOURNAL_PROMPTS[0]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || exerciseList.length > 0) return;
    fetch('/api/exercises', { headers: { accept: 'application/json' } })
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) {
          setExerciseList(j.data.exercises as ExerciseDTO[]);
          setExerciseId(j.data.exercises[0]?.id ?? '');
        }
      })
      .catch(() => undefined);
  }, [open, exerciseList.length]);

  async function assign() {
    setBusy(true);
    setMsg(null);
    try {
      await authFetch('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({
          memberId,
          kind,
          exerciseId: kind === 'EXERCISE' ? exerciseId : undefined,
          prompt: kind === 'JOURNAL_PROMPT' ? prompt : undefined,
          note: note.trim() || undefined,
        }),
      });
      setMsg('Assigned ✓');
      setNote('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not assign');
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900';

  return (
    <div className="mt-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-primary-700 dark:text-primary-400 text-sm font-medium"
      >
        {open ? '− Assign work' : '+ Assign work'}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
            className={inputClass}
          >
            <option value="EXERCISE">Exercise</option>
            <option value="JOURNAL_PROMPT">Journal prompt</option>
          </select>
          {kind === 'EXERCISE' ? (
            <select
              value={exerciseId}
              onChange={(e) => setExerciseId(e.target.value)}
              className={inputClass}
            >
              {exerciseList.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.durationMin} min)
                </option>
              ))}
            </select>
          ) : (
            <select
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className={inputClass}
            >
              {JOURNAL_PROMPTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="A note for them (optional)"
            className={inputClass}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={assign}
              disabled={busy || (kind === 'EXERCISE' && !exerciseId)}
              className="bg-primary-700 hover:bg-primary-800 rounded-full px-5 py-2 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {busy ? 'Assigning…' : 'Assign'}
            </button>
            {msg && <span className="text-sm text-neutral-500">{msg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
