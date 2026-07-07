import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deriveFocusAreas,
  isHighAcuity,
  rankTherapists,
  type MemberContext,
  type TherapistForRanking,
} from './ranking.js';

function therapist(over: Partial<TherapistForRanking> & { id: string }): TherapistForRanking {
  return {
    gender: 'FEMALE',
    specialties: [],
    modalities: [],
    handlesHighAcuity: false,
    acceptingNewClients: true,
    openSlots: 1,
    ...over,
  };
}

const EMPTY_CTX: MemberContext = {
  gad7Band: null,
  phq9Band: null,
  goals: [],
  preferredModalities: [],
  preferredTherapistGender: 'NO_PREFERENCE',
};

test('deriveFocusAreas maps bands + goals to specialties', () => {
  const ctx: MemberContext = {
    ...EMPTY_CTX,
    gad7Band: 'MODERATE',
    phq9Band: 'MILD', // below threshold → not depression
    goals: ['Better sleep', 'Process grief'],
  };
  assert.deepEqual(deriveFocusAreas(ctx), ['Anxiety', 'Grief', 'Sleep']); // sorted, no Depression
});

test('isHighAcuity true only for moderately-severe or severe', () => {
  assert.equal(isHighAcuity({ ...EMPTY_CTX, phq9Band: 'SEVERE' }), true);
  assert.equal(isHighAcuity({ ...EMPTY_CTX, gad7Band: 'MODERATELY_SEVERE' }), true);
  assert.equal(isHighAcuity({ ...EMPTY_CTX, gad7Band: 'MODERATE' }), false);
});

test('specialty match ranks a relevant therapist first', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, gad7Band: 'MODERATE' }; // needs Anxiety
  const pool = [
    therapist({ id: 'b', specialties: ['Depression'] }),
    therapist({ id: 'a', specialties: ['Anxiety'] }),
  ];
  const ranked = rankTherapists(ctx, pool);
  assert.equal(ranked[0]!.therapist.id, 'a');
  assert.ok(ranked[0]!.reasons.some((r) => r.includes('Anxiety')));
});

test('modality and gender preferences contribute and are explained', () => {
  const ctx: MemberContext = {
    ...EMPTY_CTX,
    preferredModalities: ['CBT'],
    preferredTherapistGender: 'NONBINARY',
  };
  const [match] = rankTherapists(ctx, [
    therapist({ id: 'x', gender: 'NONBINARY', modalities: ['CBT'] }),
  ]);
  assert.ok(match!.reasons.some((r) => r.includes('CBT')));
  assert.ok(match!.reasons.some((r) => r.toLowerCase().includes('preference')));
});

test('high-acuity member prefers a high-acuity therapist', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, phq9Band: 'SEVERE' };
  const ranked = rankTherapists(ctx, [
    therapist({ id: 'low', handlesHighAcuity: false, openSlots: 9 }),
    therapist({ id: 'high', handlesHighAcuity: true, openSlots: 1 }),
  ]);
  // Acuity (weight 12) outweighs the availability gap.
  assert.equal(ranked[0]!.therapist.id, 'high');
});

test('non-accepting therapists are excluded', () => {
  const ranked = rankTherapists(EMPTY_CTX, [
    therapist({ id: 'closed', acceptingNewClients: false }),
    therapist({ id: 'open', acceptingNewClients: true }),
  ]);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0]!.therapist.id, 'open');
});

test('ranking is deterministic and ties break by openSlots then id', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, gad7Band: 'MODERATE' };
  const pool = [
    therapist({ id: 'cc', specialties: ['Anxiety'], openSlots: 2 }),
    therapist({ id: 'aa', specialties: ['Anxiety'], openSlots: 2 }),
    therapist({ id: 'bb', specialties: ['Anxiety'], openSlots: 5 }),
  ];
  const first = rankTherapists(ctx, pool).map((r) => r.therapist.id);
  const second = rankTherapists(ctx, [...pool].reverse()).map((r) => r.therapist.id);
  // Same multiset of inputs → identical output regardless of input order.
  assert.deepEqual(first, second);
  // bb has more open slots (tie on score) → first; then aa before cc by id.
  assert.deepEqual(first, ['bb', 'aa', 'cc']);
});

test('empty pool yields no matches; unscreened member still ranks on availability', () => {
  assert.deepEqual(rankTherapists(EMPTY_CTX, []), []);
  const ranked = rankTherapists(EMPTY_CTX, [therapist({ id: 'only', openSlots: 3 })]);
  assert.equal(ranked.length, 1);
  assert.ok(ranked[0]!.reasons.some((r) => r.toLowerCase().includes('availability')));
});

test('same area (region + city) ranks a local therapist first', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, region: 'NY', city: 'New York' };
  const ranked = rankTherapists(ctx, [
    therapist({ id: 'far', region: 'CA', city: 'Los Angeles' }),
    therapist({ id: 'local', region: 'NY', city: 'New York' }),
  ]);
  assert.equal(ranked[0]!.therapist.id, 'local');
  assert.ok(ranked[0]!.reasons.some((r) => /your area|near you/i.test(r)));
});

test('region match (licensure) outranks a same-country-only therapist', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, region: 'NY', country: 'US' };
  const ranked = rankTherapists(ctx, [
    therapist({ id: 'other-state', region: 'TX', country: 'US' }),
    therapist({ id: 'same-state', region: 'NY', country: 'US' }),
  ]);
  assert.equal(ranked[0]!.therapist.id, 'same-state');
});

test('in-person preference excludes therapists who do not offer in-person', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, preferredSessionFormat: 'IN_PERSON' };
  const ranked = rankTherapists(ctx, [
    therapist({ id: 'online-only', sessionFormats: ['ONLINE'] }),
    therapist({ id: 'in-person', sessionFormats: ['ONLINE', 'IN_PERSON'] }),
  ]);
  // Online-only is filtered out entirely, not merely out-ranked.
  assert.deepEqual(
    ranked.map((r) => r.therapist.id),
    ['in-person'],
  );
  assert.ok(ranked[0]!.reasons.some((r) => /in-person/i.test(r)));
});

test('in-person preference requires the therapist to be in the member region', () => {
  const ctx: MemberContext = { ...EMPTY_CTX, preferredSessionFormat: 'IN_PERSON', region: 'NY' };
  const ranked = rankTherapists(ctx, [
    therapist({ id: 'ny', region: 'NY', sessionFormats: ['ONLINE', 'IN_PERSON'] }),
    therapist({ id: 'ca', region: 'CA', sessionFormats: ['ONLINE', 'IN_PERSON'] }), // wrong region
    therapist({ id: 'ny-online', region: 'NY', sessionFormats: ['ONLINE'] }), // no in-person
  ]);
  assert.deepEqual(
    ranked.map((r) => r.therapist.id),
    ['ny'],
  );
});

test('online preference ignores location entirely', () => {
  const ctx: MemberContext = {
    ...EMPTY_CTX,
    preferredSessionFormat: 'ONLINE',
    region: 'NY',
    city: 'New York',
  };
  const ranked = rankTherapists(ctx, [
    therapist({ id: 'b', region: 'CA', city: 'Los Angeles', sessionFormats: ['ONLINE'] }),
    therapist({ id: 'a', region: 'NY', city: 'New York', sessionFormats: ['ONLINE'] }),
    therapist({ id: 'inperson', region: 'NY', sessionFormats: ['IN_PERSON'] }), // filtered out
  ]);
  // Same-region/city therapist gets NO location boost online → identical scores,
  // tie broken by id, so 'a' before 'b'. The in-person-only therapist is excluded.
  assert.deepEqual(
    ranked.map((r) => r.therapist.id),
    ['a', 'b'],
  );
  assert.ok(ranked.every((r) => !r.reasons.some((x) => /your area|near you/i.test(x))));
});

test('location/format are inert when the member provides neither', () => {
  // Two identical therapists differing only by location → tie broken by id.
  const ranked = rankTherapists(EMPTY_CTX, [
    therapist({ id: 'b', region: 'NY' }),
    therapist({ id: 'a', region: 'CA' }),
  ]);
  assert.deepEqual(
    ranked.map((r) => r.therapist.id),
    ['a', 'b'],
  );
});
