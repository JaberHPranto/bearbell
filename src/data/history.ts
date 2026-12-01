import { useLiveQuery } from 'dexie-react-hooks';
import { slotsFromExercises, totals } from '@/domain/history';
import { nextPosition, ordered } from '@/domain/routines';
import { setKindsOf } from '@/domain/workout';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp, saveOp } from './sync/local-writes';
import type { RowOf } from './sync/tables';
import type { WorkoutPlan } from './workouts';
import { deletedWorkoutXp } from './xp';

export type SessionRow = RowOf<'sessions'>;
export type SessionEntry = {
  id: string;
  exerciseId: string;
  slotId: string | null;
  isAddon: boolean;
  sets: RowOf<'sets'>[];
};

export type SessionDetail = { session: SessionRow; title: string; entries: SessionEntry[] };

export type SessionListItem = {
  session: SessionRow;
  title: string;
  exerciseIds: string[];
  sets: number;
  volumeKg: number;
};

async function titleOf(store: { db: UserStore['db'] }, session: SessionRow): Promise<string> {
  const routine = session.routineId ? await store.db.routines.get(session.routineId) : undefined;
  return routine && !routine.deletedAt ? routine.name : 'Workout';
}

/** Finished workouts on this phone (the last 12 weeks), newest first. */
export function useSessionList(): SessionListItem[] | undefined {
  const store = useStore();
  const { db } = store;
  return useLiveQuery(async () => {
    const sessions = (await db.sessions.toArray())
      .filter((s) => s.deletedAt === null && s.status === 'finished')
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const ids = sessions.map((s) => s.id);
    const entries = (await db.sessionExercises.where('sessionId').anyOf(ids).toArray()).filter(
      (e) => e.deletedAt === null,
    );
    const sets = (
      await db.sets
        .where('sessionExerciseId')
        .anyOf(entries.map((e) => e.id))
        .toArray()
    ).filter((s) => s.deletedAt === null);
    return Promise.all(
      sessions.map(async (session) => {
        const mine = entries
          .filter((e) => e.sessionId === session.id)
          .sort((a, b) => a.position - b.position);
        const mySets = sets.filter((s) => mine.some((e) => e.id === s.sessionExerciseId));
        return {
          session,
          title: await titleOf(store, session),
          exerciseIds: mine.map((e) => e.exerciseId),
          ...(({ sets: n, volumeKg }) => ({ sets: n, volumeKg }))(totals(mySets)),
        };
      }),
    );
  }, [db]);
}

/** One workout in full, or null if it doesn't exist (or was deleted). */
export async function loadSessionDetail(
  db: UserStore['db'],
  sessionId: string,
): Promise<SessionDetail | null> {
  const session = await db.sessions.get(sessionId);
  if (!session || session.deletedAt) return null;
  const entries = (await db.sessionExercises.where('sessionId').equals(sessionId).toArray())
    .filter((e) => e.deletedAt === null)
    .sort((a, b) => a.position - b.position);
  const sets = (
    await db.sets
      .where('sessionExerciseId')
      .anyOf(entries.map((e) => e.id))
      .toArray()
  )
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => a.position - b.position);
  return {
    session,
    title: await titleOf({ db }, session),
    entries: entries.map((e) => ({
      id: e.id,
      exerciseId: e.exerciseId,
      slotId: e.slotId,
      isAddon: e.isAddon,
      sets: sets.filter((s) => s.sessionExerciseId === e.id),
    })),
  };
}

/** One workout in full; null once loaded if it doesn't exist, undefined while loading. */
export function useSessionDetail(sessionId: string): SessionDetail | null | undefined {
  const { db } = useStore();
  return useLiveQuery(() => loadSessionDetail(db, sessionId), [db, sessionId]);
}

/**
 * A workout shaped like a past one: the same exercises in the same order, each with that
 * day's set shape. A slot is kept only if it still exists.
 */
export async function planFromSession(
  store: UserStore,
  detail: SessionDetail,
): Promise<WorkoutPlan> {
  const { db } = store;
  const slotIds = detail.entries.flatMap((e) => (e.slotId ? [e.slotId] : []));
  const liveSlots = new Set(
    (await db.routineSlots.bulkGet(slotIds)).flatMap((s) =>
      s && s.deletedAt === null ? [s.id] : [],
    ),
  );
  const usable = new Set(
    (await db.exercises.toArray())
      .filter((e) => e.deletedAt === null && e.archivedAt === null)
      .map((e) => e.id),
  );
  const routine = detail.session.routineId
    ? await db.routines.get(detail.session.routineId)
    : undefined;
  return {
    title: detail.title,
    routineId: routine && !routine.deletedAt ? routine.id : null,
    exercises: detail.entries
      .filter((e) => usable.has(e.exerciseId))
      .map((e) => ({
        exerciseId: e.exerciseId,
        slotId: e.slotId && liveSlots.has(e.slotId) ? e.slotId : null,
        isAddon: e.isAddon,
        setKinds: setKindsOf(e.sets),
      })),
  };
}

/** Creates a routine in this program from what was done: one slot per run of the same muscle. */
export async function saveAsRoutine(
  store: UserStore,
  programId: string,
  name: string,
  exercises: { exerciseId: string }[],
): Promise<string> {
  const { db } = store;
  const library = new Map((await db.exercises.toArray()).map((e) => [e.id, e.primaryMuscle]));
  const plans = slotsFromExercises(
    exercises.flatMap(({ exerciseId }) => {
      const muscle = library.get(exerciseId);
      return muscle ? [{ exerciseId, muscle }] : [];
    }),
  );
  const existing = await db.routines.where('programId').equals(programId).toArray();
  const routineId = newId();
  const slots = plans.map((plan, position) => ({
    id: newId(),
    routineId,
    muscle: plan.muscle,
    label: null,
    minCount: plan.exerciseIds.length,
    maxCount: plan.exerciseIds.length,
    position,
    plan,
  }));
  await store.commit([
    saveOp('routines', [
      {
        id: routineId,
        programId,
        name: name.trim(),
        weekday: null,
        position: nextPosition(ordered(existing)),
        note: null,
      },
    ]),
    saveOp(
      'routineSlots',
      slots.map(({ plan: _plan, ...slot }) => slot),
    ),
    saveOp(
      'slotPoolItems',
      slots.flatMap((slot) =>
        slot.plan.exerciseIds.map((exerciseId, position) => ({
          id: newId(),
          slotId: slot.id,
          exerciseId,
          isUsual: true,
          position,
        })),
      ),
    ),
  ]);
  return routineId;
}

/**
 * Soft-deletes a workout with its exercises and sets, and takes back what it earned: the
 * records its sets set and the XP that came with them.
 */
export async function deleteSession(store: UserStore, detail: SessionDetail): Promise<void> {
  const setIds = detail.entries.flatMap((e) => e.sets.map((s) => s.id));
  const records = (await store.db.personalRecords.where('setId').anyOf(setIds).toArray()).filter(
    (r) => r.deletedAt === null,
  );
  const recordIds = records.map((r) => r.id);
  const stats = (await store.db.sessionStats.where('sessionId').equals(detail.session.id).toArray())
    .filter((r) => r.deletedAt === null)
    .map((r) => r.id);
  await store.commit([
    removeOp('sessionStats', stats),
    removeOp('personalRecords', recordIds),
    removeOp('sets', setIds),
    removeOp(
      'sessionExercises',
      detail.entries.map((e) => e.id),
    ),
    removeOp('sessions', [detail.session.id]),
    ...(await deletedWorkoutXp(store.db, detail.session, recordIds)),
  ]);
}

/** Sets of these workouts that beat a record, with what they beat (baselines left out). */
export function useSetRecords(setIds: readonly string[]): Map<string, RowOf<'personalRecords'>[]> {
  const { db } = useStore();
  const key = setIds.join(',');
  return (
    useLiveQuery(async () => {
      const rows = (await db.personalRecords.where('setId').anyOf(setIds).toArray()).filter(
        (r) => r.deletedAt === null && !r.isBaseline,
      );
      const bySet = new Map<string, RowOf<'personalRecords'>[]>();
      for (const r of rows) bySet.set(r.setId, [...(bySet.get(r.setId) ?? []), r]);
      return bySet;
    }, [db, key]) ?? new Map()
  );
}
