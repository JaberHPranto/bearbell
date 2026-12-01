import { SEED_EXERCISES } from '@db/seed/exercises';
import { SEED_ADDONS, SEED_FIVE_DAY_SPLIT, type SeedWorkout } from '@db/seed/programs';
import { PROGRAM_TEMPLATES } from '@db/seed/templates';
import { describe, expect, it } from 'vitest';

const byName = new Map(SEED_EXERCISES.map((e) => [e.name, e]));
const routines: SeedWorkout[] = [
  ...SEED_FIVE_DAY_SPLIT.routines,
  SEED_ADDONS,
  ...PROGRAM_TEMPLATES.flatMap((t) => t.days.map((d) => d.workout)),
];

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

  it('templates place at most one routine a day, a routine name meaning one recipe', () => {
    for (const t of PROGRAM_TEMPLATES) {
      const days = t.days.map((d) => d.weekday);
      expect(new Set(days).size, t.id).toBe(days.length);
      expect(days.every((d) => d >= 1 && d <= 7)).toBe(true);
      expect(t.goal).toBeGreaterThanOrEqual(1);
      const byName = new Map<string, SeedWorkout>();
      for (const { workout } of t.days) {
        const seen = byName.get(workout.name);
        if (seen) expect(seen, `${t.id}/${workout.name}`).toBe(workout);
        byName.set(workout.name, workout);
      }
    }
  });
});
