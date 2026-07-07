import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreInstrument, bandForScore } from './scoring.js';
import { getInstrument } from './instruments.js';

/** Build an answer array of `len` items summing to `target` (each 0–3). */
function answersSumming(len: number, target: number): number[] {
  assert.ok(target <= len * 3, 'target exceeds max');
  const out = new Array(len).fill(0);
  let remaining = target;
  for (let i = 0; i < len && remaining > 0; i++) {
    const v = Math.min(3, remaining);
    out[i] = v;
    remaining -= v;
  }
  return out;
}

test('GAD-7 bands at every threshold boundary', () => {
  const cases: [number, string][] = [
    [0, 'MINIMAL'],
    [4, 'MINIMAL'],
    [5, 'MILD'],
    [9, 'MILD'],
    [10, 'MODERATE'],
    [14, 'MODERATE'],
    [15, 'SEVERE'],
    [21, 'SEVERE'],
  ];
  for (const [score, band] of cases) {
    const r = scoreInstrument('GAD7', answersSumming(7, score));
    assert.equal(r.totalScore, score, `GAD7 score ${score}`);
    assert.equal(r.severityBand, band, `GAD7 band at ${score}`);
    assert.equal(r.maxScore, 21);
  }
});

test('PHQ-9 bands at every threshold boundary (incl. MODERATELY_SEVERE)', () => {
  const cases: [number, string][] = [
    [0, 'MINIMAL'],
    [4, 'MINIMAL'],
    [5, 'MILD'],
    [9, 'MILD'],
    [10, 'MODERATE'],
    [14, 'MODERATE'],
    [15, 'MODERATELY_SEVERE'],
    [19, 'MODERATELY_SEVERE'],
    [20, 'SEVERE'],
    [27, 'SEVERE'],
  ];
  for (const [score, band] of cases) {
    const r = scoreInstrument('PHQ9', answersSumming(9, score));
    assert.equal(r.totalScore, score, `PHQ9 score ${score}`);
    assert.equal(r.severityBand, band, `PHQ9 band at ${score}`);
    assert.equal(r.maxScore, 27);
  }
});

test('GAD-7 never reaches MODERATELY_SEVERE', () => {
  const def = getInstrument('GAD7');
  for (let s = 0; s <= 21; s++) {
    assert.notEqual(bandForScore(def, s), 'MODERATELY_SEVERE');
  }
});

test('rejects wrong answer count', () => {
  assert.throws(() => scoreInstrument('GAD7', [0, 0, 0]), /expects 7 answers/);
  assert.throws(() => scoreInstrument('PHQ9', new Array(8).fill(0)), /expects 9 answers/);
});

test('rejects out-of-range answer values', () => {
  const bad = new Array(7).fill(0);
  bad[0] = 4;
  assert.throws(() => scoreInstrument('GAD7', bad), /must be an integer 0–3/);
});
