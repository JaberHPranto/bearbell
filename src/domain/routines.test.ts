import { describe, expect, it } from 'vitest';
import {
  addonPick,
  groupOf,
  move,
  nextPosition,
  ordered,
  rangeLabel,
  slotIssues,
  startingPicks,
  stepRange,
  weekdayShort,
} from './routines';

const item = (id: string, position: number, isUsual = false, deletedAt: string | null = null) => ({
  id,
  exerciseId: `ex-${id}`,
  position,
  isUsual,
  deletedAt,
});

describe('ordered / nextPosition', () => {
  it('drops deleted rows and sorts by position, then id', () => {
    const rows = [item('b', 1), item('a', 1), item('c', 0), item('d', 0, false, '2026-11-01')];
    expect(ordered(rows).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });

  it('puts new rows after the last one', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([item('a', 0), item('b', 4)])).toBe(5);
  });
});

describe('move', () => {
  const list = [item('a', 0), item('b', 1), item('c', 2)];

  it('returns only rows whose position changed', () => {
    expect(move(list, 'c', -1).map((r) => [r.id, r.position])).toEqual([
      ['c', 1],
      ['b', 2],
    ]);
  });

  it('renumbers gaps left by deletions', () => {
    const gappy = [item('a', 0), item('b', 3), item('c', 7)];
    expect(move(gappy, 'a', 1).map((r) => [r.id, r.position])).toEqual([
      ['b', 0],
      ['a', 1],
      ['c', 2],
    ]);
  });

  it('does nothing past either end', () => {
    expect(move(list, 'a', -1)).toEqual([]);
    expect(move(list, 'c', 1)).toEqual([]);
    expect(move(list, 'zzz', 1)).toEqual([]);
  });
});

describe('stepRange', () => {
  it('pushes max up when min passes it, and min down when max drops below it', () => {
    expect(stepRange({ minCount: 2, maxCount: 2 }, 'min', 1)).toEqual({ minCount: 3, maxCount: 3 });
    expect(stepRange({ minCount: 3, maxCount: 3 }, 'max', -1)).toEqual({
      minCount: 2,
      maxCount: 2,
    });
  });

  it('stays within 1–10', () => {
    expect(stepRange({ minCount: 1, maxCount: 1 }, 'min', -1)).toEqual({
      minCount: 1,
      maxCount: 1,
    });
    expect(stepRange({ minCount: 2, maxCount: 10 }, 'max', 1)).toEqual({
      minCount: 2,
      maxCount: 10,
    });
  });

  it('labels a fixed count without a range', () => {
    expect(rangeLabel({ minCount: 3, maxCount: 3 })).toBe('3');
    expect(rangeLabel({ minCount: 2, maxCount: 3 })).toBe('2–3');
  });
});

describe('startingPicks', () => {
  it('starts with the usual picks in pool order', () => {
    const pool = [item('a', 0), item('b', 1, true), item('c', 2, true)];
    expect(startingPicks({ minCount: 2, maxCount: 3 }, pool)).toEqual(['ex-b', 'ex-c']);
  });

  it('tops up from the pool to reach the minimum', () => {
    const pool = [item('a', 0), item('b', 1, true), item('c', 2)];
    expect(startingPicks({ minCount: 2, maxCount: 3 }, pool)).toEqual(['ex-b', 'ex-a']);
  });

  it('never exceeds the maximum', () => {
    const pool = [item('a', 0, true), item('b', 1, true), item('c', 2, true)];
    expect(startingPicks({ minCount: 1, maxCount: 2 }, pool)).toEqual(['ex-a', 'ex-b']);
  });

  it('ignores deleted pool items and copes with a small pool', () => {
    const pool = [item('a', 0, true, '2026-11-01'), item('b', 1)];
    expect(startingPicks({ minCount: 3, maxCount: 3 }, pool)).toEqual(['ex-b']);
    expect(startingPicks({ minCount: 1, maxCount: 1 }, [])).toEqual([]);
  });
});

describe('slotIssues', () => {
  it('flags an empty pool on its own', () => {
    expect(slotIssues({ minCount: 2, maxCount: 3 }, [])).toEqual(['empty-pool']);
  });

  it('flags a pool smaller than the minimum and too many usual picks', () => {
    const pool = [item('a', 0, true), item('b', 1, true)];
    expect(slotIssues({ minCount: 1, maxCount: 1 }, pool)).toEqual(['too-many-usual']);
    expect(slotIssues({ minCount: 3, maxCount: 3 }, pool)).toEqual(['pool-too-small']);
    expect(slotIssues({ minCount: 2, maxCount: 2 }, pool)).toEqual([]);
  });
});

describe('labels', () => {
  it('maps muscles to library groups', () => {
    expect(groupOf('side_delts')).toBe('shoulders');
    expect(groupOf('lats')).toBe('back');
    expect(groupOf('abs')).toBe('core');
  });

  it('names ISO weekdays', () => {
    expect(weekdayShort(1)).toBe('Mon');
    expect(weekdayShort(7)).toBe('Sun');
    expect(weekdayShort(null)).toBeNull();
  });
});

describe('addonPick', () => {
  it('takes the first usual pick that is not in the workout yet', () => {
    const pool = [item('a', 0), item('b', 1, true), item('c', 2, true)];
    expect(addonPick(pool, new Set())).toBe('ex-b');
    expect(addonPick(pool, new Set(['ex-b']))).toBe('ex-c');
  });

  it('falls back to the rest of the pool, and to nothing when all of it is in', () => {
    const pool = [item('a', 0), item('b', 1, true)];
    expect(addonPick(pool, new Set(['ex-b']))).toBe('ex-a');
    expect(addonPick(pool, new Set(['ex-a', 'ex-b']))).toBeNull();
    expect(addonPick([], new Set())).toBeNull();
  });

  it('ignores deleted pool items', () => {
    expect(addonPick([item('a', 0, true, '2026-11-01')], new Set())).toBeNull();
  });
});
