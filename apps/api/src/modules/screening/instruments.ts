import type { InstrumentDTO } from '@izone/shared';
import type { Instrument, SeverityBand } from '../../db/schema.js';

// ─────────────────────────────────────────────────────────────────────────────
// Canonical, server-authoritative definitions of the screening instruments.
//
// ⚠️  CLINICAL CONTENT — item wording, band thresholds, and the risk-item
//     designation below are standard published GAD-7 / PHQ-9 values used here as
//     engineering defaults. They MUST be reviewed and signed off by licensed
//     clinicians before any real-world use, and the recall window / copy may
//     need localization. This is the single source of truth for both scoring
//     and what the clients render — never duplicate item text on the client.
// ─────────────────────────────────────────────────────────────────────────────

export interface BandThreshold {
  /** Lowest total score (inclusive) that falls in this band. */
  minInclusive: number;
  band: SeverityBand;
}

export interface InstrumentDefinition {
  key: Instrument;
  title: string;
  description: string;
  instructions: string;
  options: { value: number; label: string }[];
  /** Item prompts, in answer order. */
  items: string[];
  /** Band thresholds, ordered ascending by minInclusive. */
  bands: BandThreshold[];
  /**
   * Index (0-based) of an item that, when answered > 0, indicates acute risk
   * and must trigger the safety pathway. PHQ-9 item 9 (self-harm) is the only
   * one in this set; null for instruments without such an item.
   */
  riskItemIndex: number | null;
}

// The shared 4-point Likert scale used by both instruments.
const LIKERT: { value: number; label: string }[] = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'Several days' },
  { value: 2, label: 'More than half the days' },
  { value: 3, label: 'Nearly every day' },
];

const RECALL_PROMPT = 'Over the last 2 weeks, how often have you been bothered by the following?';

export const GAD7: InstrumentDefinition = {
  key: 'GAD7',
  title: 'GAD-7',
  description: 'Generalized Anxiety Disorder 7-item scale.',
  instructions: RECALL_PROMPT,
  options: LIKERT,
  items: [
    'Feeling nervous, anxious, or on edge',
    'Not being able to stop or control worrying',
    'Worrying too much about different things',
    'Trouble relaxing',
    'Being so restless that it is hard to sit still',
    'Becoming easily annoyed or irritable',
    'Feeling afraid, as if something awful might happen',
  ],
  bands: [
    { minInclusive: 0, band: 'MINIMAL' },
    { minInclusive: 5, band: 'MILD' },
    { minInclusive: 10, band: 'MODERATE' },
    { minInclusive: 15, band: 'SEVERE' },
  ],
  riskItemIndex: null,
};

export const PHQ9: InstrumentDefinition = {
  key: 'PHQ9',
  title: 'PHQ-9',
  description: 'Patient Health Questionnaire 9-item depression scale.',
  instructions: RECALL_PROMPT,
  options: LIKERT,
  items: [
    'Little interest or pleasure in doing things',
    'Feeling down, depressed, or hopeless',
    'Trouble falling or staying asleep, or sleeping too much',
    'Feeling tired or having little energy',
    'Poor appetite or overeating',
    'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
    'Trouble concentrating on things, such as reading the newspaper or watching television',
    'Moving or speaking so slowly that other people could have noticed — or the opposite, being so fidgety or restless that you have been moving around a lot more than usual',
    'Thoughts that you would be better off dead, or of hurting yourself in some way',
  ],
  bands: [
    { minInclusive: 0, band: 'MINIMAL' },
    { minInclusive: 5, band: 'MILD' },
    { minInclusive: 10, band: 'MODERATE' },
    { minInclusive: 15, band: 'MODERATELY_SEVERE' },
    { minInclusive: 20, band: 'SEVERE' },
  ],
  // PHQ-9 item 9 (index 8) is the self-harm / suicidal-ideation item.
  riskItemIndex: 8,
};

export const INSTRUMENT_DEFINITIONS: Record<Instrument, InstrumentDefinition> = {
  GAD7,
  PHQ9,
};

export function getInstrument(key: Instrument): InstrumentDefinition {
  return INSTRUMENT_DEFINITIONS[key];
}

/** The maximum possible total score for an instrument (item count × 3). */
export function maxScore(def: InstrumentDefinition): number {
  return def.items.length * 3;
}

/** Public, PHI-free representation served to clients. */
export function toInstrumentDTO(def: InstrumentDefinition): InstrumentDTO {
  return {
    key: def.key,
    title: def.title,
    description: def.description,
    instructions: def.instructions,
    options: def.options,
    items: def.items.map((text, index) => ({ index, text })),
    maxScore: maxScore(def),
  };
}
