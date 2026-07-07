import type { TherapistDTO } from '@izone/shared';
import type { Therapist } from '../../db/schema.js';

/** Public projection of a therapist row (all profile fields are public). */
export function toTherapistDTO(t: Therapist): TherapistDTO {
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    credentials: t.credentials,
    title: t.title,
    bio: t.bio,
    photoUrl: t.photoUrl ?? null,
    introVideoUrl: t.introVideoUrl ?? null,
    gender: t.gender as TherapistDTO['gender'],
    specialties: t.specialties,
    modalities: t.modalities,
    languages: t.languages,
    yearsExperience: t.yearsExperience,
    acceptingNewClients: t.acceptingNewClients,
    city: t.city ?? null,
    region: t.region ?? null,
    country: t.country ?? null,
    sessionFormats: t.sessionFormats as TherapistDTO['sessionFormats'],
  };
}
