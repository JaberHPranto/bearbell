import { describe, expect, it } from 'vitest';
import { barSummary, plateSum, sideStatus, sideTargetKg, stacked } from './plates';

describe('plates by hand', () => {
  it('splits the goal after the bar or machine', () => {
    expect(sideTargetKg(80, 0)).toBe(40);
    expect(sideTargetKg(100, 20)).toBe(40);
    expect(sideTargetKg(57.5, 17.5)).toBe(20);
    expect(sideTargetKg(15, 20)).toBe(0);
  });

  it('adds decimal plates without drift', () => {
    expect(plateSum([2.5, 1.25, 1.25, 0.5])).toBe(5.5);
    expect(plateSum([])).toBe(0);
  });

  it('20 + 20 on one side and 25 + 10 + 5 on the other both make 40', () => {
    expect(sideStatus([20, 20], 40)).toEqual({ state: 'done' });
    expect(sideStatus([25, 10, 5], 40)).toEqual({ state: 'done' });
    expect(barSummary([20, 20], [25, 10, 5], 0, 80)).toEqual({
      totalKg: 80,
      offGoalKg: 0,
      sideGapKg: 0,
    });
  });

  it('says how far a side is short or over', () => {
    expect(sideStatus([25, 10], 40)).toEqual({ state: 'short', kg: 5 });
    expect(sideStatus([25, 15, 2.5], 40)).toEqual({ state: 'over', kg: 2.5 });
  });

  it('reports the gap between sides and from the goal', () => {
    expect(barSummary([20, 20], [25, 10], 20, 100)).toEqual({
      totalKg: 95,
      offGoalKg: -5,
      sideGapKg: 5,
    });
  });

  it('lists a side heaviest first', () => {
    expect(stacked([5, 25, 10])).toEqual([25, 10, 5]);
  });
});
