import type { Instrument, SeverityBand } from '../../db/schema.js';
import { getInstrument, maxScore, type InstrumentDefinition } from './instruments.js';

export interface ScoreResult {
  totalScore: number;
  maxScore: number;
  severityBand: SeverityBand;
}

/**
 * Validate the shape of a submission against the instrument definition.
 * Throws a plain Error (the route maps it to a 400) — keeps this module pure
 * and independent of Express.
 */
export function assertValidAnswers(def: InstrumentDefinition, answers: number[]): void {
  if (answers.length !== def.items.length) {
    throw new Error(`${def.key} expects ${def.items.length} answers, received ${answers.length}`);
  }
  for (const [i, a] of answers.entries()) {
    if (!Number.isInteger(a) || a < 0 || a > 3) {
      throw new Error(`Answer ${i} must be an integer 0–3, received ${String(a)}`);
    }
  }
}

/** Map a total score to its severity band using the definition's thresholds. */
export function bandForScore(def: InstrumentDefinition, totalScore: number): SeverityBand {
  // Thresholds are ascending; the matching band is the highest whose
  // minInclusive is <= score.
  let band: SeverityBand = def.bands[0]!.band;
  for (const t of def.bands) {
    if (totalScore >= t.minInclusive) band = t.band;
  }
  return band;
}

/** Score a validated set of answers. Deterministic and side-effect free. */
export function scoreInstrument(instrument: Instrument, answers: number[]): ScoreResult {
  const def = getInstrument(instrument);
  assertValidAnswers(def, answers);
  const totalScore = answers.reduce((sum, a) => sum + a, 0);
  return {
    totalScore,
    maxScore: maxScore(def),
    severityBand: bandForScore(def, totalScore),
  };
}

const BAND_LABEL: Record<SeverityBand, string> = {
  MINIMAL: 'minimal',
  MILD: 'mild',
  MODERATE: 'moderate',
  MODERATELY_SEVERE: 'moderately severe',
  SEVERE: 'severe',
};

/** Plain-language interpretation of a band for a given instrument. */
export function bandInterpretation(instrument: Instrument, band: SeverityBand): string {
  const symptom = instrument === 'GAD7' ? 'anxiety' : 'depression';
  return `Your responses suggest ${BAND_LABEL[band]} ${symptom} symptoms over the last two weeks.`;
}

/**
 * Recommended next path, by band. `hasAcuteRisk` (e.g. a positive PHQ-9 Q9)
 * overrides everything toward immediate support.
 *
 * ⚠️ These routing rules are engineering defaults pending clinician sign-off.
 */
export function recommendedPath(band: SeverityBand, hasAcuteRisk: boolean): string {
  if (hasAcuteRisk) {
    return 'Connect with crisis support now. When you are ready, we will help you reach a therapist quickly.';
  }
  switch (band) {
    case 'MINIMAL':
    case 'MILD':
      return 'Self-guided tools and check-ins are a good fit. You can also browse therapists any time.';
    case 'MODERATE':
      return 'We recommend matching with a therapist. Self-guided tools can support you in the meantime.';
    case 'MODERATELY_SEVERE':
    case 'SEVERE':
      return 'We recommend connecting with a therapist soon. We can prioritize matching you with someone.';
  }
}
