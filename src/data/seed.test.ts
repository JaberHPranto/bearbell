import { SEED_EXERCISES } from '@db/seed/exercises';
import { SEED_ADDONS, SEED_FIVE_DAY_SPLIT, type SeedRoutine } from '@db/seed/programs';
import { describe, expect, it } from 'vitest';

const byName = new Map(SEED_EXERCISES.map((e) => [e.name, e]));
const routines: SeedRoutine[] = [...SEED_FIVE_DAY_SPLIT.routines, SEED_ADDONS];

describe('seed program', () => {
  it('uses only exercises that exist, once per slot, under the slot’s muscle', () => {
    for (const routine of routines) {
      for (const slot of routine.slots) {
        const names = [...slot.usual, ...slot.others];
        expect(new Set(names).size, `${routine.name}/${slot.muscle} repeats an exercise`).toBe(
          names.length,
        );
        for (const name of names) {
          const exercise = byName.get(name);
          expect(exercise, `${name} is not in the seed library`).toBeDefined();
          expect(exercise?.primaryMuscle, `${name} under ${slot.muscle}`).toBe(slot.muscle);
        }
      }
    }
  });

  it('starts each slot with between its minimum and maximum picks', () => {
    for (const routine of routines) {
      for (const slot of routine.slots) {
        const pool = slot.usual.length + slot.others.length;
        expect(slot.min, `${routine.name}/${slot.muscle}`).toBeLessThanOrEqual(slot.max);
        expect(slot.usual.length, `${routine.name}/${slot.muscle} usual`).toBeGreaterThanOrEqual(
          Math.min(slot.min, pool),
        );
        expect(slot.usual.length, `${routine.name}/${slot.muscle} usual`).toBeLessThanOrEqual(
          slot.max,
        );
      }
    }
  });

  it('plans Monday to Friday, one routine a day', () => {
    expect(SEED_FIVE_DAY_SPLIT.routines.map((r) => r.weekday)).toEqual([1, 2, 3, 4, 5]);
  });
});
