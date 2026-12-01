import { type Muscle, SET_KINDS, SET_SOURCES } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { z } from 'zod';
import type { AwardStatus } from '@/domain/awards';
import { celebrated, type DoneSet, detectRecords, type NewRecord } from '@/domain/records';
import { ordered, startingPicks } from '@/domain/routines';
import { trainingDate } from '@/domain/time';
import {
  finishedRows,
  type PreviousSet,
  type StartingExercise,
  setKindsOf,
  usualAfterSwap,
  type WorkoutDraft,
} from '@/domain/workout';
import { levelFor } from '@/domain/xp';
import { checkAwardsQuietly } from './awards';
import type { BearbellDb } from './db';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { saveOp } from './sync/local-writes';
import type { RowOf } from './sync/tables';
import { type WorkoutXp, workoutXp } from './xp';

// ── The draft on disk ────────────────────────────────────────────────────────────────────

const draftSchema = z.object({
  version: z.literal(1),
  sessionId: z.string(),
  routineId: z.string().nullable(),
  title: z.string(),
  startedAt: z.string(),
  exercises: z.array(
    z.object({
      id: z.string(),
      exerciseId: z.string(),
      slotId: z.string().nullable(),
      isAddon: z.boolean(),
      // Added later; drafts saved before have neither.
      swappedFromExerciseId: z.string().nullable().default(null),
      setupToday: z
        .array(z.object({ label: z.string(), value: z.string() }))
        .nullable()
        .default(null),
      sets: z.array(
        z.object({
          id: z.string(),
          kind: z.enum(SET_KINDS),
          weightKg: z.number().nullable(),
          reps: z.number().int().nullable(),
          doneAt: z.string().nullable(),
          // Added with quick log; sets saved before were all typed by hand.
          source: z.enum(SET_SOURCES).optional(),
        }),
      ),
    }),
  ),
  restSeconds: z.number(),
  restEndsAt: z.string().nullable(),
  note: z.string(),
}) satisfies z.ZodType<WorkoutDraft>;

const finishedSchema = z.object({ rowIds: z.array(z.string()) });

/** The workout in progress, or null. A draft from an older app version that no longer parses is kept aside, not lost. */
export async function loadDraft(db: BearbellDb): Promise<WorkoutDraft | null> {
  const record = await db.draft.get('active');
  if (!record) return null;
  const parsed = draftSchema.safeParse(record.value);
  if (parsed.success) return parsed.data;
  await db.meta.put({ key: `draft:unreadable:${record.savedAt}`, value: record.value });
  await db.draft.delete('active');
  return null;
}

export async function saveDraft(db: BearbellDb, draft: WorkoutDraft | null): Promise<void> {
  if (draft) await db.draft.put({ key: 'active', value: draft, savedAt: new Date().toISOString() });
  else await db.draft.delete('active');
}

export async function hasActiveDraft(db: BearbellDb): Promise<boolean> {
  return (await db.draft.get('active')) !== undefined;
}

// ── Finishing ────────────────────────────────────────────────────────────────────────────

/**
 * Writes the session, its exercises and sets (one batch, queued for upload), then swaps the
 * active draft for a "finished" safety copy that is dropped once every row has synced.
 * Row ids come from the draft, so finishing twice after a crash upserts the same rows.
 */
export type FinishResult =
  | { outcome: 'empty' }
  | {
      outcome: 'saved' /** Records beaten by this workout (baselines left out). */;
      prs: NewRecord[];
      /** XP the workout earned, whether it reached the week's goal, and the level before and after. */
      xp: Pick<WorkoutXp, 'gained' | 'goalWeek' | 'level'>;
      /** Medals and badges this workout earned (their XP is in `xp`). */
      awards: AwardStatus[];
    };

export async function finishWorkout(
  store: UserStore,
  draft: WorkoutDraft,
  endedAt: Date,
): Promise<FinishResult> {
  const rows = finishedRows(draft, endedAt, trainingDate(new Date(draft.startedAt)));
  if (!rows) return { outcome: 'empty' };
  const usual = await usualMoves(store.db, rows.exercises);
  const records = (await newRecords(store.db, rows)).map((r) => ({ id: newId(), ...r }));
  const xp = await workoutXp(
    store.db,
    rows.session,
    records.filter((r) => !r.isBaseline).map((r) => r.id),
  );
  await store.commit([
    saveOp('sessions', [rows.session]),
    saveOp('sessionExercises', rows.exercises),
    saveOp('sets', rows.sets),
    ...(usual.length ? [saveOp('slotPoolItems', usual)] : []),
    ...(records.length ? [saveOp('personalRecords', records)] : []),
    ...xp.ops,
  ]);
  const rowIds = [
    rows.session.id,
    ...rows.exercises.map((e) => e.id),
    ...rows.sets.map((s) => s.id),
  ];
  const { db } = store;
  await db.transaction('rw', db.draft, async () => {
    await db.draft.put({
      key: 'finished',
      value: { draft, rowIds },
      savedAt: new Date().toISOString(),
    });
    await db.draft.delete('active');
  });
  const awards = await checkAwardsQuietly(store);
  const gained = xp.gained + awards.xp;
  return {
    outcome: 'saved',
    prs: celebrated(records),
    xp: {
      gained,
      goalWeek: xp.goalWeek,
      level: { from: xp.level.from, to: levelFor(xp.level.from.total + gained) },
    },
    awards: awards.earned,
  };
}

/** Records this workout sets, judged against every record on the phone. */
async function newRecords(db: BearbellDb, rows: NonNullable<ReturnType<typeof finishedRows>>) {
  const exerciseIds = [...new Set(rows.exercises.map((e) => e.exerciseId))];
  const existing = (
    await db.personalRecords.where('exerciseId').anyOf(exerciseIds).toArray()
  ).filter((r) => r.deletedAt === null);
  const exerciseOf = new Map(rows.exercises.map((e) => [e.id, e.exerciseId]));
  const done: DoneSet[] = rows.sets.map((s) => ({
    setId: s.id,
    exerciseId: exerciseOf.get(s.sessionExerciseId) ?? '',
    kind: s.kind,
    weightKg: s.weightKg,
    reps: s.reps,
    completedAt: s.completedAt,
  }));
  return detectRecords(existing, done);
}

/**
 * Pool changes that come with kept swaps: what you swapped to becomes the slot's usual pick.
 * Applied swap by swap on a working copy, so two swaps in one slot compose.
 */
async function usualMoves(
  db: BearbellDb,
  exercises: { exerciseId: string; slotId: string | null; swappedFromExerciseId: string | null }[],
): Promise<RowOf<'slotPoolItems'>[]> {
  const swaps = exercises.filter((e) => e.slotId && e.swappedFromExerciseId);
  if (swaps.length === 0) return [];
  const slotIds = [...new Set(swaps.map((e) => e.slotId as string))];
  const pool = (await db.slotPoolItems.where('slotId').anyOf(slotIds).toArray()).filter(
    (p) => p.deletedAt === null,
  );
  const changed = new Map<string, RowOf<'slotPoolItems'>>();
  for (const swap of swaps) {
    const inSlot = pool.filter((p) => p.slotId === swap.slotId);
    for (const row of usualAfterSwap(
      inSlot,
      swap.swappedFromExerciseId as string,
      swap.exerciseId,
    )) {
      const at = pool.findIndex((p) => p.id === row.id);
      pool[at] = row;
      changed.set(row.id, row);
    }
  }
  return [...changed.values()];
}

/** Drops the finished safety copy once none of its rows is waiting in the outbox. */
export async function clearFinishedIfSynced(db: BearbellDb): Promise<void> {
  const record = await db.draft.get('finished');
  if (!record) return;
  const parsed = finishedSchema.safeParse(record.value);
  const rowIds = parsed.success ? parsed.data.rowIds : [];
  const ids = new Set(rowIds);
  // The outbox is small (it empties on every sync), so a scan is fine.
  const waiting = await db.outbox.filter((e) => ids.has(e.rowId)).count();
  if (waiting === 0) await db.draft.delete('finished');
}

// ── History lookups for the workout screen ───────────────────────────────────────────────

export type PreviousPerformance = { trainingDate: string; sets: PreviousSet[] };

/**
 * For each exercise, the sets of the most recent finished session that included it (this
 * session excluded). Only the phone's copy is searched: the last 12 weeks, which is plenty
 * for "what did I do last time".
 */
export async function loadPrevious(
  db: BearbellDb,
  exerciseIds: readonly string[],
  excludeSessionId?: string,
): Promise<Map<string, PreviousPerformance>> {
  const result = new Map<string, PreviousPerformance>();
  const unique = [...new Set(exerciseIds)];
  const entries = await db.sessionExercises.where('exerciseId').anyOf(unique).toArray();
  const live = entries.filter((e) => e.deletedAt === null && e.sessionId !== excludeSessionId);
  const sessions = new Map(
    (await db.sessions.bulkGet([...new Set(live.map((e) => e.sessionId))])).flatMap((s) =>
      s && s.deletedAt === null && s.status === 'finished' ? [[s.id, s] as const] : [],
    ),
  );

  for (const exerciseId of unique) {
    const latest = live
      .filter((e) => e.exerciseId === exerciseId && sessions.has(e.sessionId))
      .sort((a, b) =>
        (sessions.get(b.sessionId)?.startedAt ?? '').localeCompare(
          sessions.get(a.sessionId)?.startedAt ?? '',
        ),
      )[0];
    const session = latest && sessions.get(latest.sessionId);
    if (!latest || !session) continue;
    const sets = (await db.sets.where('sessionExerciseId').equals(latest.id).toArray())
      .filter((s) => s.deletedAt === null)
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ kind: s.kind, weightKg: s.weightKg, reps: s.reps }));
    if (sets.length) result.set(exerciseId, { trainingDate: session.trainingDate, sets });
  }
  return result;
}

export function usePrevious(
  exerciseIds: readonly string[],
  excludeSessionId: string,
): Map<string, PreviousPerformance> | undefined {
  const { db } = useStore();
  const key = [...new Set(exerciseIds)].sort().join(',');
  return useLiveQuery(
    () => loadPrevious(db, key ? key.split(',') : [], excludeSessionId),
    [db, key, excludeSessionId],
  );
}

export async function restDefaultSeconds(store: UserStore): Promise<number> {
  return (await store.db.settings.get(store.userId))?.restDefaultSeconds ?? 120;
}

export type WorkoutPlan = {
  title: string;
  routineId: string | null;
  exercises: StartingExercise[];
};

/**
 * What a workout from this routine starts with: each slot's usual picks (topped up to its
 * minimum, see startingPicks), each shaped like the last time it was done. Archived or
 * deleted exercises are skipped.
 */
export async function planFromRoutine(store: UserStore, routineId: string): Promise<WorkoutPlan> {
  const { db } = store;
  const routine = await db.routines.get(routineId);
  if (!routine || routine.deletedAt) throw new Error('Routine not found');
  const slots = ordered(await db.routineSlots.where('routineId').equals(routineId).toArray());
  const pool = await db.slotPoolItems
    .where('slotId')
    .anyOf(slots.map((s) => s.id))
    .toArray();
  const usable = new Set(
    (await db.exercises.toArray())
      .filter((e) => e.deletedAt === null && e.archivedAt === null)
      .map((e) => e.id),
  );

  const picks = slots.flatMap((slot) =>
    startingPicks(
      slot,
      pool.filter((p) => p.slotId === slot.id && usable.has(p.exerciseId)),
    ).map((exerciseId) => ({ exerciseId, slotId: slot.id })),
  );
  const previous = await loadPrevious(
    db,
    picks.map((p) => p.exerciseId),
  );
  return {
    title: routine.name,
    routineId,
    exercises: picks.map((p) => ({
      ...p,
      isAddon: false,
      setKinds: setKindsOf(previous.get(p.exerciseId)?.sets),
    })),
  };
}

/** Exercises added during a workout: shaped like last time, marked as add-ons. */
export async function addOnExercises(
  store: UserStore,
  items: { exerciseId: string; slotId: string | null }[],
  sessionId: string,
): Promise<StartingExercise[]> {
  const previous = await loadPrevious(
    store.db,
    items.map((i) => i.exerciseId),
    sessionId,
  );
  return items.map(({ exerciseId, slotId }) => ({
    exerciseId,
    slotId,
    isAddon: true,
    setKinds: setKindsOf(previous.get(exerciseId)?.sets),
  }));
}

/** The set shape to start a swapped-in exercise with: how it went last time. */
export async function setShapeFor(store: UserStore, exerciseId: string, sessionId: string) {
  const previous = await loadPrevious(store.db, [exerciseId], sessionId);
  return setKindsOf(previous.get(exerciseId)?.sets);
}

// ── Pools and add-ons for the workout screen ─────────────────────────────────────────────

/**
 * Swap options for a focus exercise (no slot): the other live exercises for the same primary
 * muscle, shaped like pool items so the swap list ranks them the same way.
 */
export function useMuscleAlternatives(exerciseId: string | null): PoolRow[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    if (!exerciseId) return [];
    const exercise = await db.exercises.get(exerciseId);
    if (!exercise) return [];
    const same = (
      await db.exercises.where('primaryMuscle').equals(exercise.primaryMuscle).toArray()
    )
      .filter((e) => e.deletedAt === null && e.archivedAt === null && e.id !== exerciseId)
      .sort(
        (a, b) => Number(b.isFavourite) - Number(a.isFavourite) || a.name.localeCompare(b.name),
      );
    return same.map((e, position) => ({
      id: e.id,
      userId: e.userId,
      createdAt: e.createdAt,
      clientUpdatedAt: e.clientUpdatedAt,
      updatedAt: e.updatedAt,
      deletedAt: null,
      slotId: '',
      exerciseId: e.id,
      isUsual: e.isFavourite,
      position,
    }));
  }, [db, exerciseId]);
}

/** A slot's live pool, usual picks first, for the swap list. */
export function useSlotPool(slotId: string | null): PoolRow[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    if (!slotId) return [];
    const items = ordered(await db.slotPoolItems.where('slotId').equals(slotId).toArray());
    return [...items.filter((i) => i.isUsual), ...items.filter((i) => !i.isUsual)];
  }, [db, slotId]);
}
type PoolRow = RowOf<'slotPoolItems'>;

export type AddonChip = { slotId: string; label: string | null; muscle: Muscle; pool: PoolRow[] };

/** The add-ons routine's slots with their pools: one chip each at the bottom of a workout. */
export function useAddonChips(): AddonChip[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const routine = ordered(await db.routines.toArray()).find((r) => r.isAddon);
    if (!routine) return [];
    const slots = ordered(await db.routineSlots.where('routineId').equals(routine.id).toArray());
    const items = await db.slotPoolItems
      .where('slotId')
      .anyOf(slots.map((s) => s.id))
      .toArray();
    return slots.map((slot) => ({
      slotId: slot.id,
      label: slot.label,
      muscle: slot.muscle,
      pool: ordered(items.filter((i) => i.slotId === slot.id)),
    }));
  }, [db]);
}
