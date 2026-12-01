import type { Muscle } from '@shared/vocab.ts';
import { daysBetween, type IsoDate } from './time';

/*
 * "Choose a focus": pick muscles (say Chest, Triceps, Abs), then the exercises for each from a
 * ranked list with suggestions pre-ticked. Built from your own setup, no AI. For each muscle: exercises from your routines' pools first (usual picks before
 * the rest), then the rest of the library; within each group the one left alone longest first.
 * A focus workout belongs to no routine: it counts toward the goal and fills no planned day.
 */

export type FocusCandidate = {
  exerciseId: string;
  muscle: Muscle;
  name: string;
  /** In one of your routines' pools. */
  inPool: boolean;
  /** A usual pick in some pool. */
  isUsual: boolean;
  /** Last time it was done; null if not in the phone's history. */
  lastDone: IsoDate | null;
};

export type FocusPick = { muscle: Muscle; count: number };

/** Muscles that usually take two exercises; the rest take one. */
const BIG: ReadonlySet<Muscle> = new Set(['chest', 'lats', 'upper_back', 'quads', 'hamstrings']);

/**
 * How many exercises a muscle gets by default: the most your routines give it in one slot
 * (their minimum), else 2 for a big muscle and 1 for the rest. Always 1–4.
 */
export function focusCount(
  muscle: Muscle,
  slots: readonly { muscle: Muscle; minCount: number }[],
): number {
  const fromRoutines = Math.max(
    0,
    ...slots.filter((s) => s.muscle === muscle).map((s) => s.minCount),
  );
  const count = fromRoutines || (BIG.has(muscle) ? 2 : 1);
  return Math.min(4, Math.max(1, count));
}

/** Pool before library, usual before not, longest-waiting first (never done last), then name. */
function rank(a: FocusCandidate, b: FocusCandidate, today: IsoDate): number {
  const wait = (c: FocusCandidate) => (c.lastDone ? daysBetween(c.lastDone, today) : -1);
  return (
    Number(b.inPool) - Number(a.inPool) ||
    Number(b.isUsual) - Number(a.isUsual) ||
    wait(b) - wait(a) ||
    a.name.localeCompare(b.name)
  );
}

/** Every option for one muscle, best first (what the review step lists). */
export function rankFocus(
  muscle: Muscle,
  candidates: readonly FocusCandidate[],
  today: IsoDate,
): FocusCandidate[] {
  return candidates.filter((c) => c.muscle === muscle).sort((a, b) => rank(a, b, today));
}

/**
 * The suggested exercises for a focus (pre-ticked in the review step), muscle by muscle in the
 * order picked, each exercise once.
 */
export function buildFocus(
  picks: readonly FocusPick[],
  candidates: readonly FocusCandidate[],
  today: IsoDate,
): { exerciseId: string; muscle: Muscle }[] {
  const taken = new Set<string>();
  return picks.flatMap(({ muscle, count }) =>
    rankFocus(muscle, candidates, today)
      .filter((c) => !taken.has(c.exerciseId))
      .slice(0, count)
      .map((c) => {
        taken.add(c.exerciseId);
        return { exerciseId: c.exerciseId, muscle };
      }),
  );
}

/** A muscle counts as neglected after this many days (or with no history). */
export const NEGLECTED_DAYS = 5;

/** Days since each muscle was last trained (0 = today); null if not in the data. */
export function daysSinceByMuscle(
  trained: readonly { trainingDate: string; muscle: Muscle }[],
  today: IsoDate,
): Map<Muscle, number> {
  const latest = new Map<Muscle, string>();
  for (const t of trained) {
    if (t.trainingDate > today) continue;
    const known = latest.get(t.muscle);
    if (!known || t.trainingDate > known) latest.set(t.muscle, t.trainingDate);
  }
  return new Map([...latest].map(([m, d]) => [m, daysBetween(d as IsoDate, today)]));
}

/** "Chest · Triceps · Abs focus" */
export const focusTitle = (labels: readonly string[]) => `${labels.join(' · ')} focus`;
