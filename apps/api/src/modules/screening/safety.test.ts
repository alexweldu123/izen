import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateSafety } from './safety.js';
import { scoreInstrument } from './scoring.js';

/** Convenience: score then evaluate, the way the route does. */
function evaluate(instrument: 'GAD7' | 'PHQ9', answers: number[]) {
  const { severityBand } = scoreInstrument(instrument, answers);
  return { severityBand, ...evaluateSafety({ instrument, answers, severityBand }) };
}

test('PHQ-9 Q9 > 0 triggers URGENT safety action + risk event', () => {
  // All other items minimal; only Q9 (index 8) positive.
  const answers = [0, 0, 0, 0, 0, 0, 0, 0, 1];
  const r = evaluate('PHQ9', answers);
  assert.equal(r.safetyAction.level, 'URGENT');
  assert.equal(r.safetyAction.showCrisisResources, true);
  assert.ok(r.riskEvent, 'a risk event must be emitted');
  assert.equal(r.riskEvent!.type, 'PHQ9_Q9_POSITIVE');
});

test('PHQ-9 Q9 severity scales with the answer value', () => {
  assert.equal(evaluate('PHQ9', [0, 0, 0, 0, 0, 0, 0, 0, 1]).riskEvent!.severity, 'MODERATE');
  assert.equal(evaluate('PHQ9', [0, 0, 0, 0, 0, 0, 0, 0, 2]).riskEvent!.severity, 'HIGH');
  assert.equal(evaluate('PHQ9', [0, 0, 0, 0, 0, 0, 0, 0, 3]).riskEvent!.severity, 'HIGH');
});

test('Q9 risk fires even when the total band is otherwise low', () => {
  // Minimal total (band MINIMAL) but Q9 positive — risk must still win.
  const r = evaluate('PHQ9', [0, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.equal(r.severityBand, 'MINIMAL');
  assert.equal(r.safetyAction.level, 'URGENT');
});

test('PHQ-9 all zeros → NONE, no risk event', () => {
  const r = evaluate('PHQ9', new Array(9).fill(0));
  assert.equal(r.safetyAction.level, 'NONE');
  assert.equal(r.safetyAction.showCrisisResources, false);
  assert.equal(r.riskEvent, null);
});

test('Severe band without Q9 → SUPPORTIVE + crisis resources + SEVERE_BAND event', () => {
  // Items 0–7 maxed (24), Q9 = 0 → SEVERE band, no acute Q9 signal.
  const r = evaluate('PHQ9', [3, 3, 3, 3, 3, 3, 3, 3, 0]);
  assert.equal(r.severityBand, 'SEVERE');
  assert.equal(r.safetyAction.level, 'SUPPORTIVE');
  assert.equal(r.safetyAction.showCrisisResources, true);
  assert.equal(r.riskEvent!.type, 'SEVERE_BAND');
});

test('GAD-7 severe → SUPPORTIVE + SEVERE_BAND event (no risk item on this instrument)', () => {
  const r = evaluate('GAD7', new Array(7).fill(3)); // 21 → SEVERE
  assert.equal(r.severityBand, 'SEVERE');
  assert.equal(r.safetyAction.level, 'SUPPORTIVE');
  assert.equal(r.riskEvent!.type, 'SEVERE_BAND');
});

test('PHQ-9 moderate band, no Q9 → NONE', () => {
  // Total 10 (MODERATE), Q9 = 0.
  const r = evaluate('PHQ9', [3, 3, 2, 2, 0, 0, 0, 0, 0]);
  assert.equal(r.severityBand, 'MODERATE');
  assert.equal(r.safetyAction.level, 'NONE');
});
