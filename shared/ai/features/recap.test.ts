import { describe, expect, it } from 'vitest';
import { runFeature } from '../pipeline.ts';
import { recapFacts, recapOutput, recapSpec } from './recap.ts';

const facts = recapFacts.parse({
  weekStart: '2026-11-30',
  goal: 5,
  trainedDays: 4,
  streakWeeks: 2,
  workouts: [{ day: 'Mon', title: 'Chest', sets: 12, volumeKg: 4200 }],
  volumeKg: 4200,
  prevVolumeKg: null,
  records: [],
  muscles: [{ group: 'chest', sets: 12 }],
  feel: null,
  food: {
    answeredDays: 3,
    cleanDays: 2,
    cleanGoal: 5,
    topSlips: [],
    proteinYesDays: 2,
    proteinAnsweredDays: 3,
  },
});
const good = {
  headline: 'A solid week',
  highlights: ['Four training days.', 'Chest led the volume.'],
  tip: 'Add a back day.',
};
const reply = (obj: unknown) => async () => ({
  text: JSON.stringify(obj),
  tokensIn: 1,
  tokensOut: 1,
  costUsd: 0,
});

describe('recap contract', () => {
  it('accepts a normal recap', async () => {
    expect(await runFeature(recapSpec, facts, reply(good))).toMatchObject({ ok: true });
  });
  it.each([
    ['one highlight', { ...good, highlights: ['Only one.'] }],
    ['five highlights', { ...good, highlights: ['a', 'b', 'c', 'd', 'e'] }],
    ['a long headline', { ...good, headline: 'x'.repeat(81) }],
    ['a long tip', { ...good, tip: 'x'.repeat(201) }],
    ['a missing tip', { headline: 'a', highlights: ['a', 'b'] }],
  ])('rejects %s', (_label, bad) => {
    expect(recapOutput.safeParse(bad).success).toBe(false);
  });
  it('lets the slow model take up to 30 seconds', () => {
    expect(recapSpec.timeoutMs).toBe(30_000);
  });
  it('sends the facts as plain JSON and nothing else', () => {
    expect(JSON.parse(recapSpec.user(facts))).toEqual(facts);
  });
  it('refuses facts outside the sanity ranges', () => {
    expect(recapFacts.safeParse({ ...facts, trainedDays: 9 }).success).toBe(false);
    expect(recapFacts.safeParse({ ...facts, volumeKg: -1 }).success).toBe(false);
  });
});
