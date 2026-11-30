import type { RecordKind, SetKind } from '@shared/vocab.ts';

/** A stored personal best (one row per time a best was set). */
export type RecordRow = {
  exerciseId: string;
  kind: RecordKind;
  value: number;
  weightKg: number;
  reps: number;
};

export type DoneSet = {
  setId: string;
  exerciseId: string;
  kind: SetKind;
  weightKg: number;
  reps: number;
  completedAt: string;
};

export type NewRecord = RecordRow & {
  setId: string;
  achievedAt: string;
  /** A starting point (first time on file), not something to celebrate. */
  isBaseline: boolean;
};

/** Estimated one-rep max (Epley), only for 1–12 reps where the estimate holds up. */
export const E1RM_MAX_REPS = 12;

export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > E1RM_MAX_REPS) return null;
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

type Candidate = { kind: RecordKind; value: number };

/** What a working set could set a record for. Bodyweight (0 kg) only counts reps. */
function candidates(set: DoneSet): Candidate[] {
  const list: Candidate[] = [{ kind: 'most_reps_at_weight', value: set.reps }];
  if (set.weightKg > 0 && set.reps >= 1) list.push({ kind: 'heaviest', value: set.weightKg });
  const e1rm = estimateOneRepMax(set.weightKg, set.reps);
  if (e1rm !== null) list.push({ kind: 'e1rm', value: e1rm });
  return list;
}

const keyOf = (exerciseId: string, kind: RecordKind, weightKg: number) =>
  kind === 'most_reps_at_weight' ? `${exerciseId}|${kind}|${weightKg}` : `${exerciseId}|${kind}`;

/**
 * The records a workout's sets set, given every record already on file.
 *
 * - Only working sets count; ties don't beat a record (strictly more).
 * - The first time an exercise has any record, everything found is a baseline, so a first
 *   session never produces a pile of "PRs". A new weight on a known exercise is a baseline
 *   for reps-at-that-weight for the same reason.
 * - Sets are taken in the order they were done, and each one has to beat the best so far
 *   including earlier sets of this workout, so only real improvements are returned.
 */
export function detectRecords(
  existing: readonly RecordRow[],
  sets: readonly DoneSet[],
): NewRecord[] {
  const best = new Map<string, number>();
  const known = new Set<string>();
  for (const r of existing) {
    known.add(r.exerciseId);
    const key = keyOf(r.exerciseId, r.kind, r.weightKg);
    best.set(key, Math.max(best.get(key) ?? -Infinity, r.value));
  }

  const found: NewRecord[] = [];
  const ordered = [...sets].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  for (const set of ordered) {
    if (set.kind !== 'working') continue;
    for (const { kind, value } of candidates(set)) {
      const key = keyOf(set.exerciseId, kind, set.weightKg);
      const current = best.get(key);
      if (current !== undefined && value <= current) continue;
      const isBaseline =
        kind === 'most_reps_at_weight' ? current === undefined : !known.has(set.exerciseId);
      best.set(key, value);
      found.push({
        exerciseId: set.exerciseId,
        kind,
        value,
        weightKg: set.weightKg,
        reps: set.reps,
        setId: set.setId,
        achievedAt: set.completedAt,
        isBaseline,
      });
    }
  }
  return found;
}

/** The record rows that count as celebrated PRs, as the distinct sets that earned one. */
export function celebrated(records: readonly NewRecord[]): NewRecord[] {
  return records.filter((r) => !r.isBaseline);
}

/** The current best per exercise and kind (reps-at-weight keeps one best per weight). */
export function currentBests(rows: readonly RecordRow[]): RecordRow[] {
  const best = new Map<string, RecordRow>();
  for (const r of rows) {
    const key = keyOf(r.exerciseId, r.kind, r.weightKg);
    const have = best.get(key);
    if (!have || r.value > have.value) best.set(key, r);
  }
  return [...best.values()];
}

export const RECORD_LABEL: Record<RecordKind, string> = {
  heaviest: 'Heaviest',
  e1rm: 'Estimated 1RM',
  most_reps_at_weight: 'Most reps',
};
