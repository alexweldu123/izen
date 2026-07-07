import type { ExerciseDTO } from '@izone/shared';
import type { Exercise } from '../../db/schema.js';

export function toExerciseDTO(e: Exercise): ExerciseDTO {
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    category: e.category,
    durationMin: e.durationMin,
    summary: e.summary,
    steps: e.steps,
  };
}
