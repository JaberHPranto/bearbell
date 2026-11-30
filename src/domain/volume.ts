import type { Muscle, SetKind } from '@shared/vocab.ts';
import { MUSCLE_GROUPS, type MuscleGroup } from './exercises';
import { estimateOneRepMax } from './records';
import { addDays, daysBetween, type IsoDate, weekStart } from './time';

/** What these functions need to know about a finished set. */
export type LoggedSet = {
  trainingDate: IsoDate;
  exerciseId: string;
  muscle: Muscle;
  kind: SetKind;
  weightKg: number;
  reps: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export type WeekVolume = { weekStart: IsoDate; volumeKg: number; workouts: number };

/**
 * Volume (working sets, weight × reps) and the number of training days for each of the last
 * `weeks` weeks ending with the one that holds `today`, oldest first. Empty weeks are kept so
 * a chart shows the gap.
 */
export function weeklyVolume(
  sets: readonly LoggedSet[],
  today: IsoDate,
  weeks: number,
): WeekVolume[] {
  const thisWeek = weekStart(today);
  const result: WeekVolume[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(thisWeek, -7 * (weeks - 1 - i)),
    volumeKg: 0,
    workouts: 0,
  }));
  const days = result.map(() => new Set<string>());
  for (const s of sets) {
    const index = result.findIndex((w) => w.weekStart === weekStart(s.trainingDate));
    const week = result[index];
    if (!week) continue;
    days[index]?.add(s.trainingDate);
    if (s.kind === 'working') week.volumeKg = round2(week.volumeKg + s.weightKg * s.reps);
  }
  return result.map((w, i) => ({ ...w, workouts: days[i]?.size ?? 0 }));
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

export type HeatCell = { date: IsoDate; trained: boolean; future: boolean };

/**
 * A calendar grid for the last `weeks` weeks: one column per week (oldest first), seven days
 * per column Monday to Sunday.
 */
export function trainingHeatmap(
  trainedDates: ReadonlySet<string>,
  today: IsoDate,
  weeks: number,
): HeatCell[][] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d);
      return { date, trained: trainedDates.has(date), future: daysBetween(today, date) > 0 };
    }),
  );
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
