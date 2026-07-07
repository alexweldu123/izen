import type { MediaAsset } from '../db/schema.js';

export interface CoverImageDTO {
  url: string;
  alt: string | null;
  width: number | null;
  height: number | null;
}

/** Convert a leftJoin'd media row into a public cover-image DTO (or null). */
export function coverFromJoinedRow(row: MediaAsset | null): CoverImageDTO | null {
  if (!row || !row.publicUrl) return null;
  return {
    url: row.publicUrl,
    alt: row.alt,
    width: row.width,
    height: row.height,
  };
}

/** Attach a `coverImage` field to any entity row. */
export function withCoverImage<T extends object>(
  entity: T,
  cover: CoverImageDTO | null,
): T & {
  coverImage: CoverImageDTO | null;
} {
  return { ...entity, coverImage: cover };
}
