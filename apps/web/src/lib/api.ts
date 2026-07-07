// API client used inside React Router loaders.
// During SSR, `request.url` is the full server-side URL; during client nav it's window.location.href.
// We resolve the API path against that origin so the same code runs in both modes.

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}
export interface ApiError {
  ok: false;
  error: { code: string; message: string; details?: unknown };
}
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export async function apiFetch<T>(request: Request, path: string): Promise<T> {
  // Resolve the API base:
  //   - Monolith (default): use the incoming request's origin. Same host
  //     serves both the SSR app and /api/*.
  //   - Split deployment: set `VITE_PUBLIC_API_URL` to the API host
  //     (e.g. `https://api.example.com`) and the path resolves there
  //     instead. Required when frontend and backend are on different domains.
  const configured = import.meta.env['VITE_PUBLIC_API_URL'] as string | undefined;
  const apiOrigin =
    configured && /^https?:\/\//.test(configured)
      ? configured.replace(/\/+$/, '')
      : new URL(request.url).origin;
  const url = new URL(path, apiOrigin);
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: request.signal,
    credentials: 'include',
  });
  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new Response(`API returned non-JSON (${res.status})`, { status: res.status || 502 });
  }
  if (!res.ok || !json.ok) {
    const message = json && json.ok === false ? json.error.message : `API error ${res.status}`;
    throw new Response(message, { status: res.status });
  }
  return json.data;
}

// ─── DTO types (mirror Drizzle row shapes; Dates serialize to ISO strings) ─

export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface CoverImageDTO {
  url: string;
  alt: string | null;
  width: number | null;
  height: number | null;
}

/** Example content resource. Replace with your own domain models. */
export interface ItemDTO {
  id: string;
  slug: string;
  status: ContentStatus;
  sortOrder: number;
  title: string;
  summary: string;
  body: string;
  coverImage: CoverImageDTO | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
