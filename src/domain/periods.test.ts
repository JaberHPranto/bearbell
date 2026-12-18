import { describe, expect, it } from 'vitest';
import {
  comparisonPeriod,
  firstTrainingDate,
  muscleStatus,
  muscleWeeks,
  percentChange,
  periodAt,
  periodDates,
  periodTitle,
  periodTotals,
  previousPeriod,
  volumeBuckets,
  weeksCovered,
} from './periods';
import { isoDate } from './time';
import type { LoggedSet } from './volume';

const TODAY = isoDate('2026-12-17'); // a Thursday

const set = (
  date: string,
  kg: number,
  reps: number,
  extra: Partial<LoggedSet> = {},
): LoggedSet => ({
  trainingDate: isoDate(date),
  exerciseId: 'row',
  muscle: 'lats',
  kind: 'working',
  weightKg: kg,
  reps,
  ...extra,
});

// The pilot fortnight: one session last week, three this week.
const PILOT = [
  set('2026-12-10', 100, 10), // last week, Thu
  set('2026-12-14', 50, 10, { muscle: 'chest' }), // Mon
  set('2026-12-14', 20, 10, { muscle: 'chest', kind: 'warmup' }),
  set('2026-12-15', 60, 10), // Tue
  set('2026-12-17', 80, 10, { muscle: 'quads' }), // Thu (today)
];

describe('periodAt', () => {
  it('starts weeks on Monday and steps back a week at a time', () => {
    expect(periodAt('week', TODAY, 0)).toMatchObject({ start: '2026-12-14', end: '2026-12-20' });
    expect(periodAt('week', TODAY, -1)).toMatchObject({ start: '2026-12-07', end: '2026-12-13' });
  });

  it('makes 2 weeks of last week plus this week', () => {
    expect(periodAt('fortnight', TODAY, 0)).toMatchObject({
      start: '2026-12-07',
      end: '2026-12-20',
    });
    expect(periodAt('fortnight', TODAY, -1)).toMatchObject({
      start: '2026-11-23',
      end: '2026-12-06',
    });
  });

  it('uses calendar months, and three of them ending with the chosen one', () => {
    expect(periodAt('month', TODAY, 0)).toMatchObject({ start: '2026-12-01', end: '2026-12-31' });
    expect(periodAt('month', TODAY, -10)).toMatchObject({ start: '2026-02-01', end: '2026-02-28' });
    expect(periodAt('quarter', TODAY, 0)).toMatchObject({ start: '2026-10-01', end: '2026-12-31' });
    expect(periodAt('quarter', TODAY, -1)).toMatchObject({
      start: '2026-07-01',
      end: '2026-09-30',
    });
  });

  it('names the window', () => {
    const at = (kind: Parameters<typeof periodAt>[0], offset: number) =>
      periodAt(kind, TODAY, offset);
    expect(periodTitle(at('week', 0))).toBe('This week');
    expect(periodTitle(at('week', -1))).toBe('Last week');
    expect(periodTitle(at('week', -2))).toBe('30 Nov – 6 Dec');
    expect(periodDates(at('week', 0))).toBe('14–20 Dec');
    expect(periodTitle(at('month', -1))).toBe('November');
    expect(periodTitle(at('quarter', 0))).toBe('Oct – Dec');
    expect(previousPeriod(at('month', 0), TODAY).start).toBe('2026-11-01');
  });
});

describe('periodTotals', () => {
  it('adds working-set volume and counts training days in the window', () => {
    expect(periodTotals(PILOT, periodAt('week', TODAY, 0))).toEqual({
      volumeKg: 500 + 600 + 800,
      workouts: 3,
      sets: 3,
    });
    expect(periodTotals(PILOT, periodAt('week', TODAY, -1))).toEqual({
      volumeKg: 1000,
      workouts: 1,
      sets: 1,
    });
  });

  it('compares the current window only with the same days of the one before', () => {
    const now = comparisonPeriod(periodAt('month', TODAY, 0), TODAY);
    expect(now).toMatchObject({ soFar: true, period: { start: '2026-11-01', end: '2026-11-17' } });
    const week = comparisonPeriod(periodAt('week', TODAY, 0), TODAY);
    expect(week.period).toMatchObject({ start: '2026-12-07', end: '2026-12-10' });
    // 31 Mar is compared with the end of February, not past it.
    const march = comparisonPeriod(
      periodAt('month', isoDate('2026-03-31'), 0),
      isoDate('2026-03-31'),
    );
    expect(march.period.end).toBe('2026-02-28');
    const done = comparisonPeriod(periodAt('month', TODAY, -1), TODAY);
    expect(done).toMatchObject({
      soFar: false,
      period: { start: '2026-10-01', end: '2026-10-31' },
    });
  });

  it('compares with the window before', () => {
    expect(percentChange(1900, 1000)).toBe(90);
    expect(percentChange(500, 1000)).toBe(-50);
    expect(percentChange(500, 0)).toBeNull();
  });
});

describe('volumeBuckets', () => {
  it('gives a week one bar per day, marks today and the days still ahead', () => {
    const bars = volumeBuckets(PILOT, periodAt('week', TODAY, 0), TODAY);
    expect(bars.map((b) => b.label)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
    expect(bars.map((b) => b.volumeKg)).toEqual([500, 600, 0, 800, 0, 0, 0]);
    expect(bars.findIndex((b) => b.today)).toBe(3);
    expect(bars.filter((b) => b.future)).toHaveLength(3);
  });

  it('labels only Mondays on 2 weeks and every 7th day on a month', () => {
    const two = volumeBuckets(PILOT, periodAt('fortnight', TODAY, 0), TODAY);
    expect(two).toHaveLength(14);
    expect(two.filter((b) => b.label).map((b) => b.label)).toEqual(['7', '14']);
    const month = volumeBuckets(PILOT, periodAt('month', TODAY, 0), TODAY);
    expect(month).toHaveLength(31);
    expect(month.filter((b) => b.label).map((b) => b.label)).toEqual(['1', '8', '15', '22', '29']);
  });

  it('gives 3 months one bar per week and names each month once', () => {
    const bars = volumeBuckets(PILOT, periodAt('quarter', TODAY, 0), TODAY);
    expect(bars[0]?.date).toBe('2026-09-28');
    expect(bars.at(-1)?.date).toBe('2026-12-28');
    expect(bars.filter((b) => b.label).map((b) => b.label)).toEqual(['Oct', 'Nov', 'Dec']);
    expect(bars.find((b) => b.date === '2026-12-14')?.volumeKg).toBe(1900);
    expect(bars.find((b) => b.today)?.date).toBe('2026-12-14');
  });
});

describe('muscleWeeks', () => {
  it('counts main-muscle working sets for one week as they are', () => {
    const week = muscleWeeks(PILOT, periodAt('week', TODAY, 0), TODAY, isoDate('2026-12-10'));
    expect(week.find((g) => g.group === 'back')).toMatchObject({ sets: 1, perWeek: 1 });
    expect(week.find((g) => g.group === 'chest')).toMatchObject({ sets: 1, status: 'low' });
    expect(week.find((g) => g.group === 'core')).toMatchObject({ sets: 0, status: 'none' });
  });

  it('averages longer windows over the weeks since training began, up to today', () => {
    const month = periodAt('month', TODAY, 0);
    // First workout 10 Dec, today 17 Dec: 8 days, so 8/7 weeks.
    expect(weeksCovered(month, TODAY, isoDate('2026-12-10'))).toBeCloseTo(8 / 7);
    // A long-time lifter: 1–17 Dec.
    expect(weeksCovered(month, TODAY, isoDate('2025-01-01'))).toBeCloseTo(17 / 7);
    // A finished month counts all of it.
    expect(weeksCovered(periodAt('month', TODAY, -1), TODAY, null)).toBeCloseTo(30 / 7);
    // Under a week of history still counts as one week.
    expect(weeksCovered(month, TODAY, isoDate('2026-12-15'))).toBe(1);
    const back = muscleWeeks(PILOT, month, TODAY, isoDate('2026-12-10')).find(
      (g) => g.group === 'back',
    );
    expect(back).toMatchObject({ sets: 2, perWeek: 1.8 });
  });

  it('rates sets per week against 10–20', () => {
    expect([0, 4, 10, 20, 21].map(muscleStatus)).toEqual(['none', 'low', 'on', 'on', 'high']);
  });

  it('finds the first training date', () => {
    expect(firstTrainingDate(PILOT)).toBe('2026-12-10');
    expect(firstTrainingDate([])).toBeNull();
  });
});
