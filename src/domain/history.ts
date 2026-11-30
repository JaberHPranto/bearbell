import type { Muscle, SetKind } from '@shared/vocab.ts';

type SetLike = { kind: SetKind; weightKg: number; reps: number };

/** Sets and volume of a past workout. Warm-ups are left out of volume, as in `summarise`. */
export function totals(sets: readonly SetLike[]): { sets: number; volumeKg: number } {
  let volume = 0;
  for (const s of sets) if (s.kind === 'working') volume += s.weightKg * s.reps;
  return { sets: sets.length, volumeKg: Math.round(volume * 100) / 100 };
}

/** Whole minutes between start and end; at least 1 for any finished workout. */
export function durationMinutes(startedAt: string, endedAt: string): number {
  return Math.max(1, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000));
}

export type SlotPlan = { muscle: Muscle; exerciseIds: string[] };

/**
 * Turns a workout's exercises into routine slots: neighbours that train the same muscle share
 * one slot (so "Chest, Chest, Chest" becomes one slot of three), in the order they were done.
 */
export function slotsFromExercises(
  exercises: readonly { exerciseId: string; muscle: Muscle }[],
): SlotPlan[] {
  const slots: SlotPlan[] = [];
  for (const { exerciseId, muscle } of exercises) {
    const last = slots.at(-1);
    if (last && last.muscle === muscle) last.exerciseIds.push(exerciseId);
    else slots.push({ muscle, exerciseIds: [exerciseId] });
  }
  return slots;
}
