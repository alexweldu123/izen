import { useEffect, useState } from 'react';
import type { CrisisResourceDTO } from '@izone/shared';

interface ResourcesPayload {
  resources: CrisisResourceDTO[];
  disclaimer: string;
}

// Fetches and renders crisis resources. Used both in the always-available
// "Get help now" overlay and on the standalone /safety page. Fetches client-side
// so it can be dropped in anywhere without a route loader.
export function CrisisResources() {
  const [data, setData] = useState<ResourcesPayload | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/safety/resources', { signal: ctrl.signal, headers: { accept: 'application/json' } })
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) setData(j.data as ResourcesPayload);
        else setError(true);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setError(true);
      });
    return () => ctrl.abort();
  }, []);

  if (error) {
    return (
      <p className="text-muted-foreground text-sm">
        If you are in immediate danger, contact your local emergency services right now.
      </p>
    );
  }

  if (!data) {
    return <p className="text-muted-foreground text-sm">Loading resources…</p>;
  }

  return (
    <div>
      <ul className="space-y-4">
        {data.resources.map((r) => (
          <li key={r.name} className="border-border rounded-lg border p-4">
            <h3 className="font-semibold">{r.name}</h3>
            <p className="text-muted-foreground mt-1 text-sm">{r.description}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
              {r.phone && (
                <a
                  className="text-primary-700 dark:text-primary-400 underline"
                  href={`tel:${r.phone}`}
                >
                  Call {r.phone}
                </a>
              )}
              {r.sms && <span className="text-primary-700 dark:text-primary-400">{r.sms}</span>}
              {r.url && (
                <a
                  className="text-primary-700 dark:text-primary-400 underline"
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Website
                </a>
              )}
              <span className="text-muted-foreground">{r.availability}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground mt-4 text-xs">{data.disclaimer}</p>
    </div>
  );
}
