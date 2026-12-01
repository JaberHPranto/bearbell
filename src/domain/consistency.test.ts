import { describe, expect, it } from 'vitest';
import { consistencyGrid, consistencyLevel } from './consistency';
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

describe('consistencyGrid', () => {
  const today = isoDate('2026-12-02'); // a Wednesday
  const activity = new Map([
    ['2026-11-30', { workouts: 1, checkIn: true, food: true }],
    ['2026-12-02', { workouts: 0, checkIn: true, food: false }],
    ['2026-12-03', { workouts: 1, checkIn: false, food: false }], // future: ignored
    ['2026-11-01', { workouts: 1, checkIn: false, food: false }], // before the grid
  ]);

  it('lays weeks out Monday first, ending with the current week', () => {
    const { weeks } = consistencyGrid(activity, today, 4);
    expect(weeks).toHaveLength(4);
    expect(weeks[0]?.[0]?.date).toBe('2026-11-09');
    expect(weeks[3]?.[0]).toMatchObject({ date: '2026-11-30', level: 3 });
    expect(weeks[3]?.[2]).toMatchObject({ date: '2026-12-02', level: 1, future: false });
    expect(weeks[3]?.[3]).toMatchObject({ date: '2026-12-03', level: 0, future: true });
  });

  it('counts trained and active days up to today', () => {
    expect(consistencyGrid(activity, today, 4)).toMatchObject({ trainedDays: 1, activeDays: 2 });
  });
});
