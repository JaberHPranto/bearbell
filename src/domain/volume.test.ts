import { describe, expect, it } from 'vitest';
import { isoDate } from './time';
import {
  type LoggedSet,
  muscleSplit,
  strengthSeries,
  trainingHeatmap,
  weeklyVolume,
} from './volume';

const TODAY = isoDate('2026-11-30'); // a Monday

const set = (
  date: string,
  kg: number,
  reps: number,
  extra: Partial<LoggedSet> = {},
): LoggedSet => ({
  trainingDate: isoDate(date),
  exerciseId: 'bench',
  muscle: 'chest',
  kind: 'working',
  weightKg: kg,
  reps,
  ...extra,
});

describe('weeklyVolume', () => {
  const sets = [
    set('2026-11-30', 60, 8), // this week (Mon)
    set('2026-11-24', 100, 5), // last week (Tue)
    set('2026-11-24', 20, 10, { kind: 'warmup' }),
    set('2026-11-26', 50, 10), // last week (Thu)
  ];

  it('lists every week oldest first, empty weeks included', () => {
    const weeks = weeklyVolume(sets, TODAY, 4);
    expect(weeks.map((w) => w.weekStart)).toEqual([
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
    expect(weeks.map((w) => w.volumeKg)).toEqual([0, 0, 1000, 480]);
  });

  it('counts training days, not sets, and leaves warm-ups out of volume', () => {
    const weeks = weeklyVolume(sets, TODAY, 2);
    expect(weeks.map((w) => w.workouts)).toEqual([2, 1]);
  });

  it('ignores sets older than the window', () => {
    expect(
      weeklyVolume([set('2026-01-05', 100, 10)], TODAY, 4).every((w) => w.volumeKg === 0),
    ).toBe(true);
  });
});

describe('muscleSplit', () => {
  it('counts working sets per group in the window, biggest first, with shares', () => {
    const sets = [
      set('2026-11-29', 60, 8),
      set('2026-11-29', 60, 8),
      set('2026-11-29', 60, 8, { muscle: 'quads' }),
      set('2026-11-29', 20, 10, { kind: 'warmup' }),
      set('2026-10-01', 60, 8), // outside the 14-day window
    ];
    const split = muscleSplit(sets, TODAY, 14);
    expect(split[0]).toEqual({ group: 'chest', sets: 2, share: 2 / 3 });
    expect(split[1]).toMatchObject({ group: 'legs', sets: 1 });
    expect(split).toHaveLength(6);
    expect(split.find((g) => g.group === 'back')).toMatchObject({ sets: 0, share: 0 });
  });

  it('is all zeros with no sets', () => {
    expect(muscleSplit([], TODAY, 28).every((g) => g.sets === 0 && g.share === 0)).toBe(true);
  });
});

describe('trainingHeatmap', () => {
  it('has a column per week, Monday to Sunday, marking trained and future days', () => {
    const grid = trainingHeatmap(new Set(['2026-11-30', '2026-11-25']), TODAY, 2);
    expect(grid).toHaveLength(2);
    expect(grid[0]?.[0]?.date).toBe('2026-11-23');
    expect(grid[1]?.[0]?.date).toBe('2026-11-30');
    expect(grid[0]?.[2]).toMatchObject({ date: '2026-11-25', trained: true, future: false });
    expect(grid[1]?.[0]).toMatchObject({ trained: true, future: false });
    expect(grid[1]?.[1]).toMatchObject({ trained: false, future: true });
  });
});

describe('strengthSeries', () => {
  it('keeps the best estimated 1RM of each day for one exercise', () => {
    const sets = [
      set('2026-11-16', 60, 8),
      set('2026-11-16', 62.5, 6),
      set('2026-11-23', 65, 8),
      set('2026-11-23', 30, 12, { exerciseId: 'curl' }),
      set('2026-11-23', 100, 20), // too many reps to estimate
    ];
    expect(strengthSeries(sets, 'bench')).toEqual([
      { date: '2026-11-16', e1rm: 76 },
      { date: '2026-11-23', e1rm: 82.33 },
    ]);
  });

  it('is empty for an exercise with nothing to estimate', () => {
    expect(strengthSeries([set('2026-11-16', 0, 12)], 'bench')).toEqual([]);
  });
});
