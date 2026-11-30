import { describe, expect, it } from 'vitest';
import {
  AWARDS,
  awardXp,
  BADGES,
  bestCleanWeek,
  cleanWeekRun,
  closest,
  type Facts,
  hadPerfectWeek,
  hasComeback,
  MEDALS,
  newlyEarned,
  proteinMonth,
  statuses,
} from './awards';

const none: Facts = {
  workouts: 0,
  sets: 0,
  volumeKg: 0,
  seconds: 0,
  records: 0,
  cleanDays: 0,
  bestGoalStreak: 0,
  maxSessionVolumeKg: 0,
  comeback: false,
  perfectWeek: false,
  benchKg: 0,
  bodyweightKg: null,
  maxLiftKg: 0,
  bestCleanWeek: 0,
  cleanWeekRun: 0,
  proteinMonth: 0,
  setups: 0,
  voiceSets: 0,
  pool: { done: 0, total: 0 },
};

describe('the award list', () => {
  it('has 25 medals in 7 ladders and 12 badges, with unique codes', () => {
    expect(MEDALS).toHaveLength(25);
    expect(new Set(MEDALS.map((m) => m.group)).size).toBe(7);
    expect(BADGES).toHaveLength(12);
    expect(new Set(AWARDS.map((a) => a.code)).size).toBe(37);
  });
  it('puts gems only at the top of the longer ladders', () => {
    const gems = MEDALS.filter((m) => m.tier === 'gem').map((m) => m.code);
    expect(gems).toEqual(['workouts-250', 'streak-52', 'lifted-1000000']);
  });
  it('pays by tier and 50 for badges', () => {
    expect(awardXp({ kind: 'medal', tier: 'bronze' })).toBe(25);
    expect(awardXp({ kind: 'medal', tier: 'gem' })).toBe(200);
    expect(awardXp({ kind: 'badge', tier: null })).toBe(50);
  });
});

describe('statuses', () => {
  it('earns nothing from nothing', () => {
    expect(statuses(none).filter((s) => s.earned)).toEqual([]);
  });
  it('earns every rung a total passes', () => {
    const got = statuses({ ...none, workouts: 12 })
      .filter((s) => s.earned)
      .map((s) => s.code);
    expect(got).toEqual(['workouts-1', 'workouts-10', 'first-rep']);
  });
  it('needs a weigh-in before Bodyweight Bench', () => {
    const find = (f: Facts) => statuses(f).find((s) => s.code === 'bodyweight-bench');
    expect(find({ ...none, benchKg: 200 })?.earned).toBe(false);
    expect(find({ ...none, benchKg: 72, bodyweightKg: 72 })?.earned).toBe(true);
    expect(find({ ...none, benchKg: 60, bodyweightKg: 72 })?.fraction).toBeCloseTo(60 / 72);
  });
  it('lists only new awards, and the closest few', () => {
    const all = statuses({ ...none, workouts: 1, sets: 90 });
    expect(newlyEarned(all, new Set(['workouts-1'])).map((a) => a.code)).toEqual(['first-rep']);
    expect(closest(all, 1).map((a) => a.code)).toEqual(['sets-100']);
  });
});

describe('facts', () => {
  it('sees a comeback after 14 full days off, not before', () => {
    expect(hasComeback(['2026-11-01', '2026-11-15'])).toBe(false);
    expect(hasComeback(['2026-11-01', '2026-11-16'])).toBe(true);
    expect(hasComeback(['2026-11-01'])).toBe(false);
  });
  it('needs five workouts in a week with a goal of five', () => {
    const days = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'];
    expect(hadPerfectWeek(days, () => 5)).toBe(true);
    expect(hadPerfectWeek(days, () => 3)).toBe(false);
    expect(hadPerfectWeek(days.slice(0, 4), () => 5)).toBe(false);
    // Two workouts on one day are one day.
    expect(hadPerfectWeek([...days.slice(0, 4), '2026-11-26'], () => 5)).toBe(false);
  });
  it('reads clean weeks, runs and protein months', () => {
    const day = (date: string, clean = true, protein = false) => ({ date, clean, protein });
    const week = (monday: string, n: number) =>
      Array.from({ length: n }, (_, i) =>
        day(`2026-11-${String(Number(monday) + i).padStart(2, '0')}`),
      );
    expect(bestCleanWeek([...week('02', 3), ...week('09', 5)])).toBe(5);
    expect(cleanWeekRun([...week('02', 5), ...week('09', 5), ...week('23', 5)])).toBe(2);
    expect(
      proteinMonth([
        day('2026-10-30', true, true),
        day('2026-11-01', true, true),
        day('2026-11-02', true, true),
      ]),
    ).toBe(2);
  });
});
