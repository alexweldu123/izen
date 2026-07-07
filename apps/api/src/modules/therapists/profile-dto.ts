import type { AdminTherapistDTO, TherapistGender } from '@izone/shared';
import type { therapists } from '../../db/index.js';

/**
 * Full therapist profile as an API payload. Used by the admin roster and by
 * the therapist's own portal profile (same shape — see MyTherapistProfileDTO).
 */
export function toTherapistProfileDTO(
  t: typeof therapists.$inferSelect,
  email: string | null,
  clientCount: number,
): AdminTherapistDTO {
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    title: t.title,
    credentials: t.credentials,
    bio: t.bio,
    gender: t.gender as TherapistGender,
    photoUrl: t.photoUrl ?? null,
    introVideoUrl: t.introVideoUrl ?? null,
    specialties: t.specialties,
    modalities: t.modalities,
    languages: t.languages,
    yearsExperience: t.yearsExperience,
    city: t.city ?? null,
    region: t.region ?? null,
    country: t.country ?? null,
    sessionFormats: t.sessionFormats as AdminTherapistDTO['sessionFormats'],
    handlesHighAcuity: t.handlesHighAcuity,
    openSlots: t.openSlots,
    email,
    active: t.active,
    acceptingNewClients: t.acceptingNewClients,
    clientCount,
    createdAt: t.createdAt.toISOString(),
  };
}
