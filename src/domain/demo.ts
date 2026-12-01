import type { Equipment, Muscle } from '@shared/vocab.ts';
import { groupOf } from './routines';

/**
 * Believable numbers for the demo history (Profile › Diagnostics). Pure and seeded, so the same
 * account gets the same story every time and the tests can pin it down.
 */

/** Small deterministic random source (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Lift = { equipment: Equipment; primaryMuscle: Muscle };

const BASE: Partial<Record<Equipment, Record<ReturnType<typeof groupOf>, number>>> = {
  barbell: { chest: 55, back: 55, shoulders: 35, arms: 25, legs: 70, core: 20 },
  smith: { chest: 45, back: 45, shoulders: 30, arms: 20, legs: 60, core: 20 },
  ez_bar: { chest: 25, back: 25, shoulders: 20, arms: 22.5, legs: 25, core: 15 },
  dumbbell: { chest: 22, back: 24, shoulders: 12, arms: 12, legs: 20, core: 10 },
  machine: { chest: 45, back: 50, shoulders: 30, arms: 30, legs: 90, core: 30 },
  cable: { chest: 20, back: 45, shoulders: 10, arms: 20, legs: 30, core: 25 },
  other: { chest: 20, back: 20, shoulders: 10, arms: 10, legs: 20, core: 10 },
};

const STEP: Partial<Record<Equipment, number>> = {
  barbell: 2.5,
  smith: 2.5,
  ez_bar: 2.5,
  dumbbell: 2,
};

/** Working weight for a lift in week `week` (0 = the first demo week): about 2.5% more a week. */
export function demoWeight(lift: Lift, week: number): number {
  if (lift.equipment === 'bodyweight') return 0;
  const base = BASE[lift.equipment]?.[groupOf(lift.primaryMuscle)] ?? 20;
  const step = STEP[lift.equipment] ?? 5;
  return Math.max(step, Math.round((base * (1 + 0.025 * week)) / step) * step);
}

/** Reps for working set `index`: 8–12, dropping a little as the sets go on. */
export function demoReps(index: number, random: () => number): number {
  return Math.max(6, 12 - index - Math.floor(random() * 3));
}
