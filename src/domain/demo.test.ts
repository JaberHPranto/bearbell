import { describe, expect, it } from 'vitest';
import { demoReps, demoWeight, seededRandom } from './demo';

describe('demo numbers', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('rounds to plates and grows week by week', () => {
    const bench = { equipment: 'barbell', primaryMuscle: 'chest' } as const;
    expect(demoWeight(bench, 0)).toBe(55);
    expect(demoWeight(bench, 8)).toBeGreaterThan(demoWeight(bench, 0));
    expect(demoWeight(bench, 8) % 2.5).toBe(0);
    expect(demoWeight({ equipment: 'dumbbell', primaryMuscle: 'biceps' }, 3) % 2).toBe(0);
    expect(demoWeight({ equipment: 'bodyweight', primaryMuscle: 'abs' }, 5)).toBe(0);
  });

  it('keeps reps between 6 and 12', () => {
    const random = seededRandom(1);
    for (let i = 0; i < 6; i++) {
      const reps = demoReps(i, random);
      expect(reps).toBeGreaterThanOrEqual(6);
      expect(reps).toBeLessThanOrEqual(12);
    }
  });
});
