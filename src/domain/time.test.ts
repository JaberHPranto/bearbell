import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  type IsoDate,
  isoDate,
  isWeekend,
  trainingDate,
  weekDates,
  weekday,
  weekStart,
} from './time';

describe('trainingDate', () => {
  it('uses the Dhaka calendar day, not UTC', () => {
    // 19:30 UTC on 1 Dec is 01:30 on 2 Dec in Dhaka (UTC+6).
    expect(trainingDate(new Date('2026-12-01T19:30:00Z'))).toBe('2026-12-02');
    expect(trainingDate(new Date('2026-12-01T17:59:00Z'))).toBe('2026-12-01');
  });

  it('a session that starts before midnight belongs to that day', () => {
    const startedAt = new Date('2026-12-01T17:45:00Z'); // 23:45 Dhaka
    expect(trainingDate(startedAt)).toBe('2026-12-01');
  });

  it('accepts another time zone', () => {
    expect(trainingDate(new Date('2026-12-01T19:30:00Z'), 'UTC')).toBe('2026-12-01');
  });
});

describe('isoDate', () => {
  it('rejects malformed and impossible dates', () => {
    expect(() => isoDate('2026-2-01')).toThrow(RangeError);
    expect(() => isoDate('2026-02-30')).toThrow(RangeError);
    expect(isoDate('2028-02-29')).toBe('2028-02-29');
  });
});

describe('weeks start on Monday', () => {
  it('weekday is ISO numbered', () => {
    expect(weekday(isoDate('2026-11-30'))).toBe(1); // Monday
    expect(weekday(isoDate('2026-12-06'))).toBe(7); // Sunday
  });

  it('weekStart of a Sunday is the Monday before', () => {
    expect(weekStart(isoDate('2026-12-06'))).toBe('2026-11-30');
    expect(weekStart(isoDate('2026-11-30'))).toBe('2026-11-30');
  });

  it('handles month and year boundaries', () => {
    expect(weekStart(isoDate('2027-01-01'))).toBe('2026-12-28');
    expect(addDays(isoDate('2026-12-31'), 1)).toBe('2027-01-01');
    expect(addDays(isoDate('2026-03-01'), -1)).toBe('2026-02-28');
  });

  it('weekDates lists Monday to Sunday', () => {
    expect(weekDates(isoDate('2026-12-03'))).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('Saturday and Sunday are the weekend', () => {
    expect(isWeekend(isoDate('2026-12-05'))).toBe(true);
    expect(isWeekend(isoDate('2026-12-04'))).toBe(false);
  });
});

describe('daysBetween', () => {
  it('counts whole days either way, across month ends', () => {
    expect(daysBetween('2026-11-22' as IsoDate, '2026-11-30' as IsoDate)).toBe(8);
    expect(daysBetween('2026-12-02' as IsoDate, '2026-11-30' as IsoDate)).toBe(-2);
    expect(daysBetween('2026-11-30' as IsoDate, '2026-11-30' as IsoDate)).toBe(0);
    expect(daysBetween('2026-02-27' as IsoDate, '2026-03-02' as IsoDate)).toBe(3);
  });
});
