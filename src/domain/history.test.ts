import { describe, expect, it } from 'vitest';
import { durationMinutes, slotsFromExercises, totals } from './history';

describe('totals', () => {
  it('counts every set but only working sets in volume', () => {
    expect(
      totals([
        { kind: 'warmup', weightKg: 20, reps: 10 },
        { kind: 'working', weightKg: 60, reps: 8 },
        { kind: 'working', weightKg: 62.5, reps: 6 },
      ]),
    ).toEqual({ sets: 3, volumeKg: 855 });
  });
  it('is zero for nothing', () => {
    expect(totals([])).toEqual({ sets: 0, volumeKg: 0 });
  });
});

describe('durationMinutes', () => {
  it('rounds to whole minutes and is at least one', () => {
    expect(durationMinutes('2026-11-30T12:00:00Z', '2026-11-30T12:47:40Z')).toBe(48);
    expect(durationMinutes('2026-11-30T12:00:00Z', '2026-11-30T12:00:05Z')).toBe(1);
  });
});

describe('slotsFromExercises', () => {
  it('groups neighbours that train the same muscle, keeping order', () => {
    expect(
      slotsFromExercises([
        { exerciseId: 'a', muscle: 'chest' },
        { exerciseId: 'b', muscle: 'chest' },
        { exerciseId: 'c', muscle: 'side_delts' },
        { exerciseId: 'd', muscle: 'chest' },
      ]),
    ).toEqual([
      { muscle: 'chest', exerciseIds: ['a', 'b'] },
      { muscle: 'side_delts', exerciseIds: ['c'] },
      { muscle: 'chest', exerciseIds: ['d'] },
    ]);
  });
  it('is empty for an empty workout', () => {
    expect(slotsFromExercises([])).toEqual([]);
  });
});
