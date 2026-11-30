import { describe, expect, it } from 'vitest';
import {
  cleanDaysPerWeek,
  cleanTagList,
  countsAsClean,
  defaultRating,
  type FoodEntry,
  foodCalendar,
  foodWeek,
  pendingFoodDay,
  proteinDays,
  tagTrends,
} from './food';
import { isoDate } from './time';

const MON = isoDate('2026-11-30');
const e = (
  date: string,
  rating: FoodEntry['rating'],
  extra: Partial<FoodEntry> = {},
): FoodEntry => ({ date, rating, protein: null, tags: [], ...extra });

describe('countsAsClean', () => {
  it('clean and mostly count; junk and treat do not', () => {
    expect([countsAsClean('clean'), countsAsClean('mostly')]).toEqual([true, true]);
    expect([countsAsClean('junk'), countsAsClean('treat')]).toEqual([false, false]);
  });
});

describe('defaultRating', () => {
  it('preselects a planned treat on weekends only, and only when the setting is on', () => {
    expect(defaultRating(isoDate('2026-11-28'), true)).toBe('treat'); // Saturday
    expect(defaultRating(isoDate('2026-11-29'), true)).toBe('treat'); // Sunday
    expect(defaultRating(isoDate('2026-11-27'), true)).toBeNull(); // Friday
    expect(defaultRating(isoDate('2026-11-28'), false)).toBeNull();
  });
});

describe('pendingFoodDay', () => {
  it('asks about yesterday until it is answered', () => {
    expect(pendingFoodDay(MON, [])).toBe('2026-11-29');
    expect(pendingFoodDay(MON, [e('2026-11-29', 'clean')])).toBeNull();
    expect(pendingFoodDay(MON, [e('2026-11-28', 'clean')])).toBe('2026-11-29');
  });
});

describe('foodWeek', () => {
  // The week of Mon 23 Nov: clean ×3, mostly, junk, weekend treats.
  const entries = [
    e('2026-11-23', 'clean'),
    e('2026-11-24', 'clean'),
    e('2026-11-25', 'mostly'),
    e('2026-11-26', 'junk'),
    e('2026-11-27', 'clean'),
    e('2026-11-28', 'treat'),
    e('2026-11-29', 'treat'),
  ];

  it('counts clean and mostly clean days against the goal; treats are neutral', () => {
    const week = foodWeek(entries, MON, 5, isoDate('2026-11-23'));
    expect(week).toMatchObject({
      cleanDays: 4,
      junkDays: 1,
      treatDays: 2,
      goal: 5,
      goalMet: false,
    });
    expect(foodWeek(entries, MON, 4, isoDate('2026-11-23')).goalMet).toBe(true);
  });

  it('lists Monday to Sunday and marks today and the future', () => {
    const week = foodWeek([e('2026-11-30', 'clean')], isoDate('2026-12-01'), 5);
    expect(week.days.map((d) => d.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(week.days[1]).toMatchObject({ isToday: true, future: false, rating: null });
    expect(week.days[2]?.future).toBe(true);
    expect(week.cleanDays).toBe(1);
  });
});

describe('cleanDaysPerWeek', () => {
  it('counts per week, oldest first, including empty weeks', () => {
    const entries = [
      e('2026-11-23', 'clean'),
      e('2026-11-24', 'mostly'),
      e('2026-11-30', 'clean'),
      e('2026-11-25', 'junk'),
    ];
    const weeks = cleanDaysPerWeek(entries, MON, 3);
    expect(weeks.map((w) => [w.weekStart, w.cleanDays])).toEqual([
      ['2026-11-16', 0],
      ['2026-11-23', 2],
      ['2026-11-30', 1],
    ]);
  });
});

describe('foodCalendar', () => {
  it('has a column per week with each day’s rating', () => {
    const grid = foodCalendar([e('2026-11-24', 'junk')], MON, 2);
    expect(grid).toHaveLength(2);
    expect(grid[0]?.[1]).toEqual({ date: '2026-11-24', rating: 'junk', future: false });
    expect(grid[1]?.[1]).toMatchObject({ date: '2026-12-01', rating: null, future: true });
  });
});

describe('tagTrends and proteinDays', () => {
  const entries = [
    e('2026-11-29', 'mostly', { tags: ['Fried', 'Home food'], protein: 'yes' }),
    e('2026-11-28', 'junk', { tags: ['Fried', 'Fried'], protein: 'no' }),
    e('2026-11-27', 'clean', { tags: ['Home food'], protein: 'yes' }),
    e('2026-10-01', 'junk', { tags: ['Fried'], protein: 'yes' }),
  ];
  it('counts each tag once per day within the window, most used first', () => {
    expect(tagTrends(entries, MON, 30)).toEqual([
      { tag: 'Fried', count: 2 },
      { tag: 'Home food', count: 2 },
    ]);
  });
  it('counts protein days among answered days in the window', () => {
    expect(proteinDays(entries, MON, 30)).toEqual({ yes: 2, answered: 3 });
    expect(proteinDays([e('2026-11-29', 'clean')], MON, 30)).toEqual({ yes: 0, answered: 0 });
  });
});

describe('cleanTagList', () => {
  it('trims, drops blanks and duplicates ignoring case, and caps the list', () => {
    expect(cleanTagList([' Sweets ', 'sweets', '', 'Fried'])).toEqual(['Sweets', 'Fried']);
    expect(cleanTagList(Array.from({ length: 20 }, (_, i) => `t${i}`))).toHaveLength(12);
  });
});
