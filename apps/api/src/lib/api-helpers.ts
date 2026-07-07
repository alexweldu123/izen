import type { Request } from 'express';

export interface Pagination {
  page: number;
  limit: number;
  offset: number;
}

export function parsePagination(req: Request, defaultLimit = 20, maxLimit = 100): Pagination {
  const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10) || 1);
  const requested = parseInt(String(req.query['limit'] ?? defaultLimit), 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, requested));
  return { page, limit, offset: (page - 1) * limit };
}

export interface PaginatedEnvelope<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function paginated<T>(
  items: T[],
  page: number,
  limit: number,
  total: number,
): PaginatedEnvelope<T> {
  return {
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

export function fail(code: string, message: string, details?: unknown) {
  return { ok: false as const, error: { code, message, details } };
}
