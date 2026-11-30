import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { ordered } from '@/domain/routines';
import { type IsoDate, trainingDate, weekStart } from '@/domain/time';
import {
  muscleRecency,
  type PlannedRoutine,
  planWeek,
  type Recency,
  type WeekPlan,
} from '@/domain/week';
import { newId } from './ids';
import type { Program } from './programs';
import { usePrograms } from './programs';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp, saveOp } from './sync/local-writes';

/** Today's training date (Dhaka), kept fresh across midnight and when the app comes back. */
export function useTrainingToday(): IsoDate {
  const [today, setToday] = useState(() => trainingDate(new Date()));
  useEffect(() => {
    const refresh = () => setToday(trainingDate(new Date()));
    const id = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}

export type WeekView = {
  program: Program;
  today: IsoDate;
  plan: WeekPlan;
  /** Days since each muscle group was last trained (from the phone's last 12 weeks). */
  recency: Recency[];
  /** The latest finished session of each routine, on any week (the phone's last 12 weeks). */
  lastDone: Map<string, IsoDate>;
};

/**
 * This week for the active program: the plan from `planWeek`, built from the routines, the
 * finished sessions and the skips on the phone. Undefined while loading or with no program.
 */
export function useWeek(): WeekView | undefined {
  const { db } = useStore();
  const programs = usePrograms();
  const today = useTrainingToday();
  const active = programs?.active;

  const data = useLiveQuery(async () => {
    if (!active) return null;
    const start = weekStart(today);
    const routines = (await db.routines.where('programId').equals(active.id).toArray()).filter(
      (r) => r.deletedAt === null,
    );
    const sessions = (await db.sessions.toArray()).filter(
      (s) => s.deletedAt === null && s.status === 'finished',
    );
    const skipped = (await db.weekActions.where('weekStart').equals(start).toArray())
      .filter((a) => a.deletedAt === null && a.action === 'skipped')
      .map((a) => a.routineId);

    // For "last trained": each recent session's exercises, by primary muscle.
    const sessionDates = new Map(sessions.map((s) => [s.id, s.trainingDate]));
    const entries = await db.sessionExercises
      .where('sessionId')
      .anyOf([...sessionDates.keys()])
      .toArray();
    const muscles = new Map((await db.exercises.toArray()).map((e) => [e.id, e.primaryMuscle]));
    const trained = entries.flatMap((e) => {
      const trainingDateOf = sessionDates.get(e.sessionId);
      const muscle = muscles.get(e.exerciseId);
      return e.deletedAt === null && trainingDateOf && muscle
        ? [{ trainingDate: trainingDateOf, muscle }]
        : [];
    });
    return { routines, sessions, skipped, trained };
  }, [db, active?.id, today]);

  return useMemo(() => {
    if (!active || !data) return undefined;
    const planned: PlannedRoutine[] = ordered(data.routines);
    return {
      program: active,
      today,
      plan: planWeek({
        today,
        routines: planned,
        sessions: data.sessions.map((s) => ({
          routineId: s.routineId,
          trainingDate: s.trainingDate,
        })),
        skipped: new Set(data.skipped),
        goal: active.daysPerWeek,
      }),
      recency: muscleRecency(data.trained, today),
      lastDone: lastDoneByRoutine(data.sessions),
    };
  }, [active, data, today]);
}

// ── Skipping ─────────────────────────────────────────────────────────────────────────────

export async function skipRoutine(store: UserStore, routineId: string, week: IsoDate) {
  const existing = (await store.db.weekActions.where('weekStart').equals(week).toArray()).find(
    (a) => a.routineId === routineId && a.deletedAt === null,
  );
  if (existing) return;
  await store.commit([
    saveOp('weekActions', [{ id: newId(), weekStart: week, routineId, action: 'skipped' }]),
  ]);
}

export async function unskipRoutine(store: UserStore, routineId: string, week: IsoDate) {
  const rows = (await store.db.weekActions.where('weekStart').equals(week).toArray()).filter(
    (a) => a.routineId === routineId && a.deletedAt === null,
  );
  await store.commit([
    removeOp(
      'weekActions',
      rows.map((a) => a.id),
    ),
  ]);
}

function lastDoneByRoutine(
  sessions: readonly { routineId: string | null; trainingDate: string }[],
): Map<string, IsoDate> {
  const latest = new Map<string, IsoDate>();
  for (const s of sessions) {
    if (!s.routineId) continue;
    const date = s.trainingDate as IsoDate;
    const known = latest.get(s.routineId);
    if (!known || date > known) latest.set(s.routineId, date);
  }
  return latest;
}
