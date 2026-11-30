import { recapFacts } from '@shared/ai/features/recap.ts';
import { describe, expect, it } from 'vitest';
import { buildRecapFacts, type RecapInput, recapWeek } from './recap';
import { isoDate } from './time';

describe('recapWeek', () => {
  it('writes this week’s recap on Saturday and Sunday', () => {
    expect(recapWeek(isoDate('2026-12-05'))).toEqual({ weekStart: '2026-11-30', canWrite: true });
    expect(recapWeek(isoDate('2026-12-06'))).toEqual({ weekStart: '2026-11-30', canWrite: true });
  });
  it('shows last week’s on Monday but never writes it late', () => {
    expect(recapWeek(isoDate('2026-12-07'))).toEqual({ weekStart: '2026-11-30', canWrite: false });
  });
  it('stays quiet Tuesday to Friday', () => {
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
      expect(recapWeek(isoDate(d))).toBeNull();
  });
});

const set = (
  muscle: 'chest' | 'lats' | 'quads',
  weightKg: number,
  reps: number,
  kind: 'working' | 'warmup' = 'working',
) => ({
  kind,
  weightKg,
  reps,
  muscle,
  exerciseId: `ex-${muscle}`,
});

const week: RecapInput = {
  weekStart: isoDate('2026-11-30'),
  goal: 5,
  cleanGoal: 5,
  streakWeeks: 3,
  sessions: [
    {
      trainingDate: isoDate('2026-11-30'),
      title: 'Chest',
      sets: [set('chest', 20, 10, 'warmup'), set('chest', 60, 8), set('chest', 60, 8)],
    },
    { trainingDate: isoDate('2026-12-01'), title: 'Back', sets: [set('lats', 50, 10)] },
    { trainingDate: isoDate('2026-12-01'), title: 'Legs', sets: [set('quads', 100, 5)] },
  ],
  prevVolumeKg: 1999.6,
  records: [{ exercise: 'Bench Press', kind: 'heaviest', value: 60, weightKg: 60 }],
  daily: [
    { quality: 4, energy: 2, sleep: 3, soreness: 3 },
    { quality: 5, energy: 3, sleep: null, soreness: 1 },
    { quality: null, energy: null, sleep: null, soreness: null },
  ],
  food: [
    { rating: 'clean', protein: 'yes', tags: ['Home food'] },
    { rating: 'junk', protein: 'no', tags: ['Fried', 'soft drink', 'Fried', 'Mystery'] },
    { rating: 'mostly', protein: null, tags: ['Fried'] },
    { rating: 'treat', protein: 'unsure', tags: [] },
  ],
  slipTags: ['Soft drink', 'Fried', 'Sweets'],
};

describe('buildRecapFacts', () => {
  const facts = buildRecapFacts(week);

  it('summarises workouts by day, with working sets and volume only', () => {
    expect(facts.workouts).toEqual([
      { day: 'Mon', title: 'Chest', sets: 2, volumeKg: 960 },
      { day: 'Tue', title: 'Back', sets: 1, volumeKg: 500 },
      { day: 'Tue', title: 'Legs', sets: 1, volumeKg: 500 },
    ]);
    expect(facts.volumeKg).toBe(1960);
    expect(facts.prevVolumeKg).toBe(2000);
  });
  it('counts training days, not workouts', () => {
    expect(facts.trainedDays).toBe(2);
  });
  it('lists the muscle groups worked, biggest first, skipping empty ones', () => {
    expect(facts.muscles.map((m) => m.sets).sort((a, b) => b - a)).toEqual(
      facts.muscles.map((m) => m.sets),
    );
    expect(facts.muscles.reduce((n, m) => n + m.sets, 0)).toBe(4);
    expect(facts.muscles.every((m) => m.sets > 0)).toBe(true);
  });
  it('averages only the answers that exist', () => {
    expect(facts.feel).toEqual({ quality: 4.5, energy: 2.5, sleep: 3, soreDays: 1 });
  });
  it('has no feel section when nothing was answered', () => {
    expect(
      buildRecapFacts({
        ...week,
        daily: [{ quality: null, energy: null, sleep: null, soreness: null }],
      }).feel,
    ).toBeNull();
  });
  it('summarises food from the person’s own slip tags, ignoring others', () => {
    expect(facts.food).toEqual({
      answeredDays: 4,
      cleanDays: 2,
      cleanGoal: 5,
      topSlips: ['Fried', 'Soft drink'],
      proteinYesDays: 1,
      proteinAnsweredDays: 3,
    });
  });
  it('produces something the contract accepts', () => {
    expect(recapFacts.safeParse(facts).success).toBe(true);
  });
  it('handles a week with no data at all', () => {
    const empty = buildRecapFacts({
      ...week,
      sessions: [],
      records: [],
      daily: [],
      food: [],
      prevVolumeKg: null,
    });
    expect(empty).toMatchObject({
      trainedDays: 0,
      volumeKg: 0,
      workouts: [],
      muscles: [],
      feel: null,
    });
    expect(recapFacts.safeParse(empty).success).toBe(true);
  });
});
