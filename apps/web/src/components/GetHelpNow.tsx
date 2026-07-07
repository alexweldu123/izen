import { useEffect, useState } from 'react';
import { CrisisResources } from './CrisisResources';

// A persistent, always-available crisis affordance. Per the clinical-safety
// requirement it ships site-wide and stays reachable from every screen. Opens
// an overlay listing crisis resources; closable with Escape or the backdrop.
export function GetHelpNow() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-red-700 focus:ring-2 focus:ring-red-400 focus:outline-none"
      >
        Get help now
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Crisis resources"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-neutral-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">You're not alone</h2>
                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                  If you are in crisis or thinking about harming yourself, reach out now.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-md px-2 py-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                ✕
              </button>
            </div>
            <div className="mt-4">
              <CrisisResources />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
