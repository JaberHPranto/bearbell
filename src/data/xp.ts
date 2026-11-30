import type { XpSource } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { recordedWeek } from '@/domain/programs';
import { addDays, type IsoDate, weekStart } from '@/domain/time';
import {
  type GoalStreak,
  goalReached,
  goalStreak,
  type Level,
  levelFor,
  paidPrs,
  totalXp,
  XP,
} from '@/domain/xp';
import type { BearbellDb } from './db';
import { newId } from './ids';
import { useStore } from './store-context';
import { removeOp, saveOp, type WriteOp } from './sync/local-writes';
import { useTrainingToday } from './week';

async function liveEvent(db: BearbellDb, source: XpSource, refId: string) {
  return (await db.xpEvents.where('source').equals(source).toArray()).find(
    (e) => e.refId === refId && e.deletedAt === null,
  );
}

/**
 * Brings one ledger row in line with what should be true: written when it is missing, taken
 * back when what earned it is gone, and left alone when it exists (its amount stays as paid).
 */
export async function xpOps(
  db: BearbellDb,
  source: XpSource,
  refId: string,
  earned: { amount: number; at: string } | null,
): Promise<WriteOp[]> {
  const existing = await liveEvent(db, source, refId);
  if (earned && !existing) return [saveOp('xpEvents', [{ id: newId(), source, refId, ...earned }])];
  if (!earned && existing) return [removeOp('xpEvents', [existing.id])];
  return [];
}

/** Finished workouts on the phone in one training week, optionally leaving one out. */
async function workoutsInWeek(db: BearbellDb, week: IsoDate, leaveOut?: string): Promise<number> {
  const end = addDays(week, 6);
  return (await db.sessions.toArray()).filter(
    (s) =>
      s.deletedAt === null &&
      s.status === 'finished' &&
      s.id !== leaveOut &&
      s.trainingDate >= week &&
      s.trainingDate <= end,
  ).length;
}

/** The goal that applied to a week: its record, else the active program's. */
async function goalOfWeek(db: BearbellDb, week: IsoDate): Promise<number | null> {
  const recorded = recordedWeek(await db.programWeeks.toArray(), week);
  if (recorded) return recorded.goal;
  const active = (await db.programs.toArray()).find((p) => p.deletedAt === null && p.isActive);
  return active?.daysPerWeek ?? null;
}

export type WorkoutXp = {
  ops: WriteOp[];
  gained: number;
  goalWeek: boolean;
  level: { from: Level; to: Level };
};

/**
 * The XP a finished workout earns: the workout itself, up to three records and, when it is
 * the one that reaches the week's goal, the goal bonus. Goes into the same batch as the workout.
 */
export async function workoutXp(
  db: BearbellDb,
  session: { id: string; trainingDate: string; endedAt: string },
  newRecordIds: readonly string[],
): Promise<WorkoutXp> {
  const at = session.endedAt;
  const ops: WriteOp[] = [];
  let gained = 0;
  const earn = async (source: XpSource, refId: string, amount: number) => {
    const added = await xpOps(db, source, refId, { amount, at });
    if (added.length) gained += amount;
    ops.push(...added);
    return added.length > 0;
  };
  await earn('workout', session.id, XP.workout);
  for (const id of newRecordIds.slice(0, paidPrs(newRecordIds.length))) await earn('pr', id, XP.pr);
  const week = weekStart(session.trainingDate as IsoDate);
  const goal = await goalOfWeek(db, week);
  const done = (await workoutsInWeek(db, week, session.id)) + 1;
  const goalWeek =
    goal !== null && goalReached(done, goal) && (await earn('goal_week', week, XP.goalWeek));
  const before = totalXp((await db.xpEvents.toArray()).filter((e) => e.deletedAt === null));
  return {
    ops,
    gained,
    goalWeek,
    level: { from: levelFor(before), to: levelFor(before + gained) },
  };
}

/**
 * Takes back what a deleted workout earned: its XP, its records' XP, and the week's goal bonus
 * if the week no longer reaches the goal without it.
 */
export async function deletedWorkoutXp(
  db: BearbellDb,
  session: { id: string; trainingDate: string },
  recordIds: readonly string[],
): Promise<WriteOp[]> {
  const ops: WriteOp[] = [...(await xpOps(db, 'workout', session.id, null))];
  for (const id of recordIds) ops.push(...(await xpOps(db, 'pr', id, null)));
  const week = weekStart(session.trainingDate as IsoDate);
  const goal = await goalOfWeek(db, week);
  if (goal !== null && !goalReached(await workoutsInWeek(db, week, session.id), goal)) {
    ops.push(...(await xpOps(db, 'goal_week', week, null)));
  }
  return ops;
}

/** A clean or mostly-clean day pays; anything else (or no answer) pays nothing. */
export const cleanDayXp = (db: BearbellDb, date: string, clean: boolean, at: string) =>
  xpOps(db, 'clean_day', date, clean ? { amount: XP.cleanDay, at } : null);

export type XpView = { level: Level; streak: GoalStreak };

/** Level and goal-week streak, from the ledger on the phone. Undefined while loading. */
export function useXp(): XpView | undefined {
  const { db } = useStore();
  const today = useTrainingToday();
  const events = useLiveQuery(
    async () => (await db.xpEvents.toArray()).filter((e) => e.deletedAt === null),
    [db],
  );
  return useMemo(() => {
    if (!events) return undefined;
    const weeks = events.filter((e) => e.source === 'goal_week').map((e) => e.refId);
    return { level: levelFor(totalXp(events)), streak: goalStreak(weeks, today) };
  }, [events, today]);
}
