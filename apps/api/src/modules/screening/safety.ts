import type { SafetyAction } from '@izone/shared';
import type { Instrument, RiskSeverity, SeverityBand } from '../../db/schema.js';
import { getInstrument } from './instruments.js';

// ─────────────────────────────────────────────────────────────────────────────
// Deterministic safety triage.
//
// ⚠️  CLINICAL LOGIC — the thresholds and copy here are engineering defaults.
//     The escalation rules (what counts as URGENT, what risk events to emit,
//     the member-facing wording) MUST be reviewed and signed off by licensed
//     clinicians + legal before any real-world use. Keep this module pure and
//     deterministic so it can be unit-tested and audited.
// ─────────────────────────────────────────────────────────────────────────────

export interface RiskEventDescriptor {
  type: string;
  severity: RiskSeverity;
  detail: Record<string, unknown>;
}

export interface SafetyEvaluation {
  safetyAction: SafetyAction;
  /** Non-null when a RiskEvent should be appended to the audit trail. */
  riskEvent: RiskEventDescriptor | null;
}

const URGENT_MESSAGE =
  'Your answers indicate you may be having thoughts of harming yourself. You are not alone and help is available right now.';

const SEVERE_MESSAGE =
  'Your symptoms are in the severe range. Support is available — consider reaching out now.';

/**
 * Evaluate a scored submission for safety concerns.
 *
 * Precedence:
 *   1. A positive response on the instrument's risk item (PHQ-9 Q9 > 0) → URGENT.
 *   2. A SEVERE band (without an explicit risk item) → SUPPORTIVE + crisis resources.
 *   3. A MODERATELY_SEVERE band → SUPPORTIVE.
 *   4. Otherwise → NONE.
 *
 * Pure: returns what *should* happen; persistence is the caller's job.
 */
export function evaluateSafety(input: {
  instrument: Instrument;
  answers: number[];
  severityBand: SeverityBand;
}): SafetyEvaluation {
  const def = getInstrument(input.instrument);
  const riskIndex = def.riskItemIndex;
  const riskAnswer = riskIndex !== null ? (input.answers[riskIndex] ?? 0) : 0;

  // 1. Acute self-harm signal — highest precedence.
  if (riskAnswer > 0) {
    return {
      safetyAction: {
        level: 'URGENT',
        message: URGENT_MESSAGE,
        showCrisisResources: true,
      },
      riskEvent: {
        type: 'PHQ9_Q9_POSITIVE',
        // 1 = "several days" → MODERATE; 2–3 → HIGH.
        severity: riskAnswer >= 2 ? 'HIGH' : 'MODERATE',
        detail: { instrument: input.instrument, riskItemIndex: riskIndex, riskAnswer },
      },
    };
  }

  // 2. Severe overall symptom burden.
  if (input.severityBand === 'SEVERE') {
    return {
      safetyAction: {
        level: 'SUPPORTIVE',
        message: SEVERE_MESSAGE,
        showCrisisResources: true,
      },
      riskEvent: {
        type: 'SEVERE_BAND',
        severity: 'MODERATE',
        detail: { instrument: input.instrument, severityBand: input.severityBand },
      },
    };
  }

  // 3. Moderately severe — supportive nudge, no crisis overlay, no risk event.
  if (input.severityBand === 'MODERATELY_SEVERE') {
    return {
      safetyAction: {
        level: 'SUPPORTIVE',
        message: 'Your symptoms are elevated. Connecting with a therapist soon is recommended.',
        showCrisisResources: false,
      },
      riskEvent: null,
    };
  }

  // 4. No elevated concern.
  return {
    safetyAction: { level: 'NONE', message: '', showCrisisResources: false },
    riskEvent: null,
  };
}
