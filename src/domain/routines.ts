import type { Muscle } from '@shared/vocab.ts';
import { MUSCLE_GROUPS, type MuscleGroup } from './exercises';

/** Slot bounds, mirrored by the `routine_slots_count_range` check in Postgres. */
export const SLOT_COUNT_MIN = 1;
export const SLOT_COUNT_MAX = 10;

type Positioned = { id: string; position: number };

/** Live rows (not soft-deleted) in their saved order; ties broken by id so order is stable. */
export function ordered<T extends Positioned & { deletedAt: string | null }>(
  rows: readonly T[],
): T[] {
  return rows
    .filter((r) => r.deletedAt === null)
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

export function nextPosition(rows: readonly Positioned[]): number {
  return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
}

/**
 * Moves one item and renumbers the list 0..n-1. Returns only the items whose position changed,
 * so a reorder writes (and syncs) as few rows as possible.
 */
export function move<T extends Positioned>(list: readonly T[], id: string, by: -1 | 1): T[] {
  const from = list.findIndex((x) => x.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return [];
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (!item) return [];
  next.splice(to, 0, item);
  return next.flatMap((x, position) => (x.position === position ? [] : [{ ...x, position }]));
}

export type SlotRange = { minCount: number; maxCount: number };

/** Keeps min ≤ max and both inside 1..10 when either end is stepped. */
export function stepRange(range: SlotRange, end: 'min' | 'max', by: number): SlotRange {
  const clamp = (n: number) => Math.min(SLOT_COUNT_MAX, Math.max(SLOT_COUNT_MIN, n));
  if (end === 'min') {
    const minCount = clamp(range.minCount + by);
    return { minCount, maxCount: Math.max(minCount, range.maxCount) };
  }
  const maxCount = clamp(range.maxCount + by);
  return { minCount: Math.min(range.minCount, maxCount), maxCount };
}

export function rangeLabel({ minCount, maxCount }: SlotRange): string {
  return minCount === maxCount ? `${minCount}` : `${minCount}–${maxCount}`;
}

export function groupOf(muscle: Muscle): MuscleGroup {
  for (const [group, muscles] of Object.entries(MUSCLE_GROUPS)) {
    if ((muscles as readonly Muscle[]).includes(muscle)) return group as MuscleGroup;
  }
  return 'core';
}

type PoolItem = Positioned & { exerciseId: string; isUsual: boolean; deletedAt: string | null };

/**
 * The exercises a workout starts with for this slot: the usual picks in pool order, topped up
 * from the rest of the pool until the slot's minimum is met, and never more than its maximum.
 */
export function startingPicks(slot: SlotRange, pool: readonly PoolItem[]): string[] {
  const live = ordered(pool);
  const usual = live.filter((p) => p.isUsual);
  const others = live.filter((p) => !p.isUsual);
  const picks = usual.slice(0, slot.maxCount);
  for (const p of others) {
    if (picks.length >= slot.minCount) break;
    picks.push(p);
  }
  return picks.map((p) => p.exerciseId);
}

/**
 * The exercise an add-on chip adds: the slot's first usual pick that isn't already in the
 * workout, else the first of the pool. Null when the pool is empty or all of it is in already.
 */
export function addonPick(
  pool: readonly PoolItem[],
  inWorkout: ReadonlySet<string>,
): string | null {
  const free = ordered(pool).filter((p) => !inWorkout.has(p.exerciseId));
  return (free.find((p) => p.isUsual) ?? free[0])?.exerciseId ?? null;
}

export type SlotIssue = 'empty-pool' | 'too-many-usual' | 'pool-too-small';

/** Things worth flagging in the editor; none of them block saving. */
export function slotIssues(slot: SlotRange, pool: readonly PoolItem[]): SlotIssue[] {
  const live = ordered(pool);
  const issues: SlotIssue[] = [];
  if (live.length === 0) return ['empty-pool'];
  if (live.length < slot.minCount) issues.push('pool-too-small');
  if (live.filter((p) => p.isUsual).length > slot.maxCount) issues.push('too-many-usual');
  return issues;
}

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_LONG = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/** ISO weekday 1–7 → "Mon"; null → null. */
export function weekdayShort(weekday: number | null): string | null {
  return weekday === null ? null : (WEEKDAY_SHORT[weekday - 1] ?? null);
}
