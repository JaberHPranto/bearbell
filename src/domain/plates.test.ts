import { describe, expect, it } from 'vitest';
import { loadPlates, stockOf } from './plates';

const SIZES = [25, 20, 15, 10, 5, 2.5, 1.25];

describe('loadPlates', () => {
  it('puts the same plates on both sides when there are enough', () => {
    const load = loadPlates(100, 20, stockOf(SIZES));
    expect(load).toMatchObject({ left: [25, 15], right: [25, 15], totalKg: 100, exact: true });
    expect(load.mixed).toBe(false);
  });

  it('splits a side when one plate is short: 25 on one side, 15 + 10 on the other', () => {
    const stock = { 25: 1, 20: 0, 15: 1, 10: 3, 5: 2, 2.5: 4, 1.25: 2 };
    const load = loadPlates(70, 20, stock);
    expect(load.left).toEqual([25]);
    expect(load.right).toEqual([15, 10]);
    expect(load).toMatchObject({ totalKg: 70, exact: true, mixed: true });
  });

  it('still prefers identical sides when a different mix allows them', () => {
    const stock = { 25: 1, 20: 2, 15: 2, 10: 4, 5: 4, 2.5: 4, 1.25: 2 };
    const load = loadPlates(70, 20, stock);
    expect(load.left).toEqual([20, 5]);
    expect(load.right).toEqual([20, 5]);
  });

  it('handles decimal bars, machines and targets', () => {
    expect(loadPlates(27.5, 7.5, stockOf(SIZES))).toMatchObject({
      left: [10],
      right: [10],
      exact: true,
    });
    expect(loadPlates(22.5, 17.5, stockOf(SIZES))).toMatchObject({
      left: [2.5],
      right: [2.5],
      exact: true,
    });
  });

  it('a machine with no weight of its own (base 0) works too', () => {
    expect(loadPlates(150, 0, stockOf(SIZES))).toMatchObject({
      left: [25, 25, 20, 5],
      right: [25, 25, 20, 5],
      exact: true,
    });
  });

  it('loads the nearest lighter total when the target cannot be made', () => {
    expect(loadPlates(151, 20, stockOf(SIZES))).toMatchObject({ totalKg: 150, exact: false });
    expect(loadPlates(60, 20, { 10: 1, 5: 2 })).toMatchObject({
      left: [10],
      right: [5, 5],
      totalKg: 40,
      exact: false,
    });
  });

  it('is just the bar when the target is at or under it, or there are no plates', () => {
    expect(loadPlates(20, 20, stockOf(SIZES))).toMatchObject({ left: [], right: [], exact: true });
    expect(loadPlates(15, 20, stockOf(SIZES))).toMatchObject({ totalKg: 20, exact: false });
    expect(loadPlates(60, 20, {})).toMatchObject({ left: [], totalKg: 20 });
  });

  it('stays quick with a big stock and a heavy target', () => {
    const start = performance.now();
    const load = loadPlates(397.5, 20, stockOf(SIZES, 6));
    expect(load.exact).toBe(true);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
