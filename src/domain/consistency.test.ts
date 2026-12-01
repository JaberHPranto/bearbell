import { describe, expect, it } from 'vitest';
import {
  addMonths,
  consistencyLevel,
  daysInMonth,
  type Month,
  monthView,
  yearView,
} from './consistency';
import { isoDate } from './time';

describe('consistencyLevel', () => {
  it('ranks a full day above a workout above a log-only day', () => {
    expect(consistencyLevel(undefined)).toBe(0);
    expect(consistencyLevel({ workouts: 0, checkIn: false, food: false })).toBe(0);
    expect(consistencyLevel({ workouts: 0, checkIn: false, food: true })).toBe(1);
    expect(consistencyLevel({ workouts: 1, checkIn: true, food: false })).toBe(2);
    expect(consistencyLevel({ workouts: 2, checkIn: true, food: true })).toBe(3);
  });
});

describe('months', () => {
  it('steps across year ends and knows month lengths', () => {
    expect(addMonths('2026-12' as Month, 1)).toBe('2027-01');
    expect(addMonths('2027-01' as Month, -1)).toBe('2026-12');
    expect(addMonths('2026-03' as Month, -14)).toBe('2025-01');
    expect(daysInMonth('2028-02' as Month)).toBe(29);
    expect(daysInMonth('2026-11' as Month)).toBe(30);
  });
});

describe('monthView', () => {
  const today = isoDate('2026-12-02'); // a Wednesday
  const activity = new Map([
    ['2026-12-01', { workouts: 1, checkIn: true, food: true }],
    ['2026-12-02', { workouts: 0, checkIn: true, food: false }],
    ['2026-12-03', { workouts: 1, checkIn: false, food: false }], // future: ignored
  ]);

  it('pads to whole Monday-first weeks', () => {
    // 1 December 2026 is a Tuesday.
    const { weeks } = monthView(activity, '2026-12' as Month, today);
    expect(weeks[0]?.[0]).toBeNull();
    expect(weeks[0]?.[1]).toMatchObject({ date: '2026-12-01', day: 1, level: 3 });
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('ignores the future and counts trained and active days', () => {
    const view = monthView(activity, '2026-12' as Month, today);
    expect(view.weeks[0]?.[3]).toMatchObject({ date: '2026-12-03', level: 0, future: true });
    expect(view).toMatchObject({ trainedDays: 1, activeDays: 2 });
  });

  it('builds a year of months', () => {
    const year = yearView(activity, 2026, today);
    expect(year.map((m) => m.month)).toHaveLength(12);
    expect(year[11]?.trainedDays).toBe(1);
  });
});
