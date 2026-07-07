import { useEffect, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';
const STORAGE_KEY = 'theme';

// Module-level store. SSR-safe: `window` is only touched inside the
// browser-only init function and event handlers.
let theme: Theme = 'system';
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Resolves the active rendering mode given the user choice. */
export function resolveTheme(t: Theme): 'light' | 'dark' {
  if (t === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return t;
}

/** Apply the resolved class to `<html>`. Idempotent. */
function applyDocumentTheme(t: Theme): void {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(t);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

let initialized = false;

/** Called once on the client to sync from localStorage and listen for OS changes. */
export function initTheme(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) as Theme | null;
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      theme = stored;
    }
  } catch {
    /* localStorage blocked — fall through to default */
  }
  applyDocumentTheme(theme);

  // React to OS theme changes when the user is in 'system' mode.
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (theme === 'system') {
      applyDocumentTheme(theme);
      emit();
    }
  };
  mq.addEventListener('change', onChange);

  emit();
}

export function setTheme(next: Theme): void {
  theme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore */
  }
  applyDocumentTheme(next);
  emit();
}

export function getTheme(): Theme {
  return theme;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

const getServerSnapshot = (): Theme => 'system';

/**
 * Reactive theme. On the first server render this returns `'system'` to
 * keep markup stable across hydration; the resolved theme syncs in on
 * mount when `initTheme()` runs.
 */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, getServerSnapshot);
}

/** Boots the theme store. Call once near the app root. */
export function useThemeBootstrap(): void {
  useEffect(() => {
    initTheme();
  }, []);
}
