import type { Muscle, SetKind } from '@shared/vocab.ts';
import { MUSCLE_GROUPS, type MuscleGroup } from './exercises';
import { estimateOneRepMax } from './records';
import { daysBetween, type IsoDate } from './time';

/** What these functions need to know about a finished set. */
export type LoggedSet = {
  trainingDate: IsoDate;
  exerciseId: string;
  muscle: Muscle;
  kind: SetKind;
  weightKg: number;
  reps: number;
};

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** A volume total for reading: whole kilograms with thousands separators, e.g. "31,225". */
export function formatVolume(kg: number): string {
  return grouped.format(Math.round(kg));
}

/** A volume total short enough to sit above a bar: "950", "11.8k", "31k". */
export function compactVolume(kg: number): string {
  const n = Math.round(kg);
  if (n < 1000) return String(n);
  return `${Math.round(n / 100) / 10}k`;
}

export type GroupShare = { group: MuscleGroup; sets: number; share: number };

const GROUP_OF = new Map<Muscle, MuscleGroup>(
  (Object.entries(MUSCLE_GROUPS) as [MuscleGroup, readonly Muscle[]][]).flatMap(
    ([group, muscles]) => muscles.map((m) => [m, group] as const),
  ),
);

/**
 * Working sets per muscle group over the last `days` days (counting from `today`), with each
 * group's share of the total. Every group is listed, biggest first, so a neglected one shows as 0.
 */
export function muscleSplit(
  sets: readonly LoggedSet[],
  today: IsoDate,
  days: number,
): GroupShare[] {
  const counts = new Map<MuscleGroup, number>(
    (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((g) => [g, 0]),
  );
  let total = 0;
  for (const s of sets) {
    const age = daysBetween(s.trainingDate, today);
    if (s.kind !== 'working' || age < 0 || age >= days) continue;
    const group = GROUP_OF.get(s.muscle);
    if (!group) continue;
    counts.set(group, (counts.get(group) ?? 0) + 1);
    total++;
  }
  return [...counts.entries()]
    .map(([group, n]) => ({ group, sets: n, share: total === 0 ? 0 : n / total }))
    .sort((a, b) => b.sets - a.sets);
}

export type StrengthPoint = { date: IsoDate; e1rm: number };

/** Best estimated 1RM per training day for one exercise, oldest first (working sets, 1–12 reps). */
export function strengthSeries(sets: readonly LoggedSet[], exerciseId: string): StrengthPoint[] {
  const best = new Map<IsoDate, number>();
  for (const s of sets) {
    if (s.exerciseId !== exerciseId || s.kind !== 'working') continue;
    const e1rm = estimateOneRepMax(s.weightKg, s.reps);
    if (e1rm === null) continue;
    best.set(s.trainingDate, Math.max(best.get(s.trainingDate) ?? 0, e1rm));
  }
  return [...best.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, e1rm]) => ({ date, e1rm }));
}
