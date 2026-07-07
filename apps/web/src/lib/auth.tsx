import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { RegisterInput, UserRole } from '@izone/shared';

// Client-side auth for the SPA half of the app. The access token lives in
// memory only (never localStorage — it can't be read by XSS that way); the
// refresh token is an httpOnly cookie the browser sends automatically. On load
// we silently call /refresh to restore a session from that cookie.

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  register: (input: RegisterInput) => Promise<AuthUser>;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** fetch() with the bearer token attached + one transparent refresh-and-retry on 401. */
  authFetch: <T>(path: string, init?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function apiUrl(path: string): string {
  const configured = import.meta.env['VITE_PUBLIC_API_URL'] as string | undefined;
  if (configured && /^https?:\/\//.test(configured)) {
    return configured.replace(/\/+$/, '') + path;
  }
  return path; // same-origin (monolith): relative path resolves against current host
}

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    // Zod validation errors carry the specific field-level reasons here.
    details?: { formErrors?: string[]; fieldErrors?: Record<string, string[]> };
  };
}

/**
 * Build the most specific human-readable message from an error envelope. For
 * validation errors the generic "Invalid request data" message is unhelpful, so
 * we surface the field-level reasons (e.g. "Must include a number") instead.
 */
function messageFromEnvelope(json: ApiEnvelope<unknown> | null, status: number): string {
  const error = json?.error;
  if (!error) return `Request failed (${status})`;
  const fieldMsgs = error.details?.fieldErrors
    ? Object.values(error.details.fieldErrors).flat().filter(Boolean)
    : [];
  const formMsgs = error.details?.formErrors ?? [];
  const specific = [...fieldMsgs, ...formMsgs];
  return specific.length > 0 ? specific.join('. ') : error.message;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !json?.ok) {
    throw new Error(messageFromEnvelope(json, res.status));
  }
  return json.data as T;
}

interface AuthSuccess {
  accessToken: string;
  user: AuthUser;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  // Token in a ref so authFetch always reads the latest without re-renders.
  const tokenRef = useRef<string | null>(null);

  const applySession = useCallback((s: AuthSuccess) => {
    tokenRef.current = s.accessToken;
    setUser(s.user);
    setStatus('authenticated');
    return s.user;
  }, []);

  const clearSession = useCallback(() => {
    tokenRef.current = null;
    setUser(null);
    setStatus('anonymous');
  }, []);

  const refresh = useCallback(async (): Promise<boolean> => {
    try {
      const data = await postJson<AuthSuccess>('/api/auth/refresh', {});
      applySession(data);
      return true;
    } catch {
      clearSession();
      return false;
    }
  }, [applySession, clearSession]);

  // Restore a session from the refresh cookie on first client render.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const register = useCallback(
    async (input: RegisterInput) =>
      applySession(await postJson<AuthSuccess>('/api/auth/register', input)),
    [applySession],
  );

  const login = useCallback(
    async (email: string, password: string) =>
      applySession(await postJson<AuthSuccess>('/api/auth/login', { email, password })),
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await postJson('/api/auth/logout', {});
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const authFetch = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const run = async (): Promise<Response> => {
        const headers = new Headers(init.headers);
        headers.set('accept', 'application/json');
        if (init.body && !headers.has('content-type')) {
          headers.set('content-type', 'application/json');
        }
        if (tokenRef.current) headers.set('authorization', `Bearer ${tokenRef.current}`);
        return fetch(apiUrl(path), { ...init, headers, credentials: 'include' });
      };

      let res = await run();
      if (res.status === 401 && (await refresh())) {
        res = await run(); // retry once with the rotated token
      }
      const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
      if (!res.ok || !json?.ok) {
        throw new Error(messageFromEnvelope(json, res.status));
      }
      return json.data as T;
    },
    [refresh],
  );

  return (
    <AuthContext.Provider value={{ user, status, register, login, logout, authFetch }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
