import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as shared from '@izone/shared';
import {
  completeExerciseSchema,
  createAssignmentSchema,
  createJournalSchema,
  moodCheckInSchema,
} from '@izone/shared';

test('journal entries are private by default — sharing is not a creation input', () => {
  // Even if a client tries to set sharing on create, Zod strips it: a member
  // must take an explicit, separate action to share.
  const parsed = createJournalSchema.parse({
    kind: 'FREEFORM',
    body: 'a private note',
    sharedWithTherapist: true,
  });
  assert.ok(!('sharedWithTherapist' in parsed));
  assert.deepEqual(Object.keys(parsed).sort(), ['body', 'kind']);
});

test('mood check-in input is minimal and streak-free', () => {
  const parsed = moodCheckInSchema.parse({ mood: 3, streak: 99, count: 7 });
  // Unknown gamification fields are dropped; only mood/note/factors survive.
  assert.deepEqual(Object.keys(parsed).sort(), ['factors', 'mood']);
  assert.ok(!('streak' in parsed) && !('count' in parsed));
});

test('no exported symbol in the shared contract references streaks/gamification', () => {
  const offenders = Object.keys(shared).filter((k) => /streak|gamif|badge|leaderboard/i.test(k));
  assert.deepEqual(offenders, []);
});

test('exercise completion accepts only an optional reflection note', () => {
  assert.deepEqual(Object.keys(completeExerciseSchema.parse({})), []);
  assert.equal(completeExerciseSchema.parse({ note: 'felt calmer' }).note, 'felt calmer');
});

test('assignment kind drives required fields', () => {
  // EXERCISE needs an exerciseId.
  assert.equal(
    createAssignmentSchema.safeParse({
      memberId: '00000000-0000-0000-0000-000000000000',
      kind: 'EXERCISE',
    }).success,
    false,
  );
  assert.equal(
    createAssignmentSchema.safeParse({
      memberId: '00000000-0000-0000-0000-000000000000',
      kind: 'EXERCISE',
      exerciseId: '11111111-1111-1111-1111-111111111111',
    }).success,
    true,
  );
  // JOURNAL_PROMPT needs a prompt.
  assert.equal(
    createAssignmentSchema.safeParse({
      memberId: '00000000-0000-0000-0000-000000000000',
      kind: 'JOURNAL_PROMPT',
    }).success,
    false,
  );
  assert.equal(
    createAssignmentSchema.safeParse({
      memberId: '00000000-0000-0000-0000-000000000000',
      kind: 'JOURNAL_PROMPT',
      prompt: 'Reflect on a small win',
    }).success,
    true,
  );
});
