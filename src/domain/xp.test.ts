import { describe, expect, it } from 'vitest';
import type { IsoDate } from './time';
import { goalReached, goalStreak, levelFor, paidPrs, totalXp, xpToNext } from './xp';

const d = (s: string) => s as IsoDate;

describe('levels', () => {
  it('needs 250 × (n + 1) to leave level n', () => {
    expect(xpToNext(1)).toBe(500);
    expect(xpToNext(4)).toBe(1250);
  });
  it('starts at level 1 and moves up on the boundary', () => {
    expect(levelFor(0)).toEqual({ level: 1, total: 0, into: 0, needed: 500 });
    expect(levelFor(499).level).toBe(1);
    expect(levelFor(500)).toEqual({ level: 2, total: 500, into: 0, needed: 750 });
    expect(levelFor(500 + 750 + 100)).toMatchObject({ level: 3, into: 100, needed: 1000 });
  });
  it('never goes below level 1', () => {
    expect(levelFor(-50).level).toBe(1);
  });
  it('adds up events', () => {
    expect(totalXp([{ amount: 100 }, { amount: 25 }])).toBe(125);
  });
});

describe('pr xp', () => {
  it('pays at most three records per workout', () => {
    expect([0, 1, 3, 5].map(paidPrs)).toEqual([0, 1, 3, 3]);
  });
});

describe('goal week', () => {
  it('is hit at the goal or above', () => {
    expect(goalReached(4, 5)).toBe(false);
    expect(goalReached(5, 5)).toBe(true);
    expect(goalReached(6, 5)).toBe(true);
  });
});

describe('goalStreak', () => {
  const today = d('2026-11-26'); // Thursday; this week starts 2026-11-23
  it('is zero with nothing', () => {
    expect(goalStreak([], today)).toEqual({ current: 0, best: 0, hitThisWeek: false });
  });
  it('counts back from last week while this week is still open', () => {
    const r = goalStreak(['2026-11-16', '2026-11-09', '2026-11-02'], today);
    expect(r).toEqual({ current: 3, best: 3, hitThisWeek: false });
  });
  it('adds this week once its goal is hit', () => {
    expect(goalStreak(['2026-11-23', '2026-11-16'], today)).toMatchObject({
      current: 2,
      hitThisWeek: true,
    });
  });
  it('ends when a whole week passes without the goal', () => {
    const r = goalStreak(['2026-11-02', '2026-10-26', '2026-10-19'], today);
    expect(r.current).toBe(0);
    expect(r.best).toBe(3);
  });
  it('keeps the best run after a gap', () => {
    const r = goalStreak(
      ['2026-11-16', '2026-11-02', '2026-10-26', '2026-10-19', '2026-10-12'],
      today,
    );
    expect(r).toMatchObject({ current: 1, best: 4 });
  });
  it('works across the new year', () => {
    expect(goalStreak(['2026-12-28', '2026-12-21'], d('2027-01-02')).current).toBe(2);
  });
});
