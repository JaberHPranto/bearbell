import type { Muscle } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  buildFocus,
  daysSinceByMuscle,
  type FocusCandidate,
  type FocusPick,
  focusCount,
  focusTitle,
} from '@/domain/focus';
import { ordered } from '@/domain/routines';
import { type IsoDate, trainingDate } from '@/domain/time';
import { setKindsOf } from '@/domain/workout';
import type { BearbellDb } from './db';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { loadPrevious, type WorkoutPlan } from './workouts';

/** Live pool items of live, non-add-on routines, with their slot's muscle. */
async function routinePools(db: BearbellDb) {
  const routines = new Set(
    ordered(await db.routines.toArray())
      .filter((r) => !r.isAddon)
      .map((r) => r.id),
  );
  const slots = ordered(await db.routineSlots.toArray()).filter((s) => routines.has(s.routineId));
  const slotIds = new Set(slots.map((s) => s.id));
  const pool = ordered(await db.slotPoolItems.toArray()).filter((p) => slotIds.has(p.slotId));
  return { slots, pool };
}

export type FocusData = {
  /** Muscles you have exercises for, with days since each was last trained (if known). */
  muscles: { muscle: Muscle; daysSince: number | null; count: number }[];
};

/** What the focus picker shows: each muscle's last-trained day and default exercise count. */
export function useFocusData(): FocusData | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const today = trainingDate(new Date());
    const exercises = (await db.exercises.toArray()).filter(
      (e) => e.deletedAt === null && e.archivedAt === null,
    );
    const { slots } = await routinePools(db);
    const sessions = new Map(
      (await db.sessions.toArray())
        .filter((s) => s.deletedAt === null && s.status === 'finished')
        .map((s) => [s.id, s.trainingDate]),
    );
    const muscleOf = new Map(exercises.map((e) => [e.id, e.primaryMuscle]));
    const trained = (await db.sessionExercises.toArray()).flatMap((e) => {
      const date = sessions.get(e.sessionId);
      const muscle = muscleOf.get(e.exerciseId);
      return e.deletedAt === null && date && muscle ? [{ trainingDate: date, muscle }] : [];
    });
    const since = daysSinceByMuscle(trained, today);
    const present = new Set(exercises.map((e) => e.primaryMuscle));
    return {
      muscles: [...present].map((muscle) => ({
        muscle,
        daysSince: since.get(muscle) ?? null,
        count: focusCount(muscle, slots),
      })),
    };
  }, [db]);
}

/** Builds the workout for a focus: exercises per muscle, each shaped like last time. */
export async function planFocus(
  store: UserStore,
  picks: readonly FocusPick[],
  labels: readonly string[],
  today: IsoDate = trainingDate(new Date()),
): Promise<WorkoutPlan> {
  const { db } = store;
  const muscles = new Set(picks.map((p) => p.muscle));
  const exercises = (await db.exercises.toArray()).filter(
    (e) => e.deletedAt === null && e.archivedAt === null && muscles.has(e.primaryMuscle),
  );
  const { pool } = await routinePools(db);
  const previous = await loadPrevious(
    db,
    exercises.map((e) => e.id),
  );
  const candidates: FocusCandidate[] = exercises.map((e) => {
    const items = pool.filter((p) => p.exerciseId === e.id);
    return {
      exerciseId: e.id,
      muscle: e.primaryMuscle,
      name: e.name,
      inPool: items.length > 0,
      isUsual: items.some((p) => p.isUsual),
      lastDone: (previous.get(e.id)?.trainingDate as IsoDate | undefined) ?? null,
    };
  });
  return {
    title: focusTitle(labels),
    routineId: null,
    exercises: buildFocus(picks, candidates, today).map(({ exerciseId }) => ({
      exerciseId,
      slotId: null,
      isAddon: false,
      setKinds: setKindsOf(previous.get(exerciseId)?.sets),
    })),
  };
}
