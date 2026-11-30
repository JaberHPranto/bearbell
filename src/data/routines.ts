import type { Muscle } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { move, nextPosition, ordered } from '@/domain/routines';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp } from './sync/local-writes';
import type { RowOf } from './sync/tables';

export type Routine = RowOf<'routines'>;
export type RoutineSlot = RowOf<'routineSlots'>;
export type PoolItem = RowOf<'slotPoolItems'>;

export type RoutineSummary = { routine: Routine; slots: RoutineSlot[] };

/** A routine with its live slots and each slot's live pool, all in saved order. */
export type RoutineTree = {
  routine: Routine;
  slots: RoutineSlot[];
  pools: Map<string, PoolItem[]>;
};

/** A program's live routines in list order, each with its slots (for the summary line). */
export function useRoutines(programId: string | undefined): RoutineSummary[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    if (!programId) return [];
    const routines = await db.routines.where('programId').equals(programId).toArray();
    const slots = await db.routineSlots
      .where('routineId')
      .anyOf(routines.map((r) => r.id))
      .toArray();
    const live = ordered(slots);
    return ordered(routines).map((routine) => ({
      routine,
      slots: live.filter((s) => s.routineId === routine.id),
    }));
  }, [db, programId]);
}

/** `null` once loaded if the routine doesn't exist (or was deleted); `undefined` while loading. */
export function useRoutineTree(routineId: string): RoutineTree | null | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const routine = await db.routines.get(routineId);
    if (!routine || routine.deletedAt) return null;
    const slots = ordered(await db.routineSlots.where('routineId').equals(routineId).toArray());
    const items = await db.slotPoolItems
      .where('slotId')
      .anyOf(slots.map((s) => s.id))
      .toArray();
    const pools = new Map(
      slots.map((s) => [s.id, ordered(items.filter((i) => i.slotId === s.id))]),
    );
    return { routine, slots, pools };
  }, [db, routineId]);
}

// ── Routines ─────────────────────────────────────────────────────────────────────────────

export async function createRoutine(
  store: UserStore,
  programId: string,
  name: string,
): Promise<string> {
  const id = newId();
  const existing = await store.db.routines.where('programId').equals(programId).toArray();
  await store.save('routines', [
    {
      id,
      programId,
      name: name.trim(),
      weekday: null,
      position: nextPosition(ordered(existing)),
      note: null,
    },
  ]);
  return id;
}

export function updateRoutine(
  store: UserStore,
  routine: Routine,
  changes: Partial<Pick<Routine, 'name' | 'weekday' | 'note'>>,
): Promise<void> {
  return store.save('routines', [{ ...routine, ...changes }]);
}

/** Soft-deletes the routine with its slots and pools in one step. Past sessions keep their data. */
export async function deleteRoutine(store: UserStore, tree: RoutineTree): Promise<void> {
  const poolIds = [...tree.pools.values()].flat().map((p) => p.id);
  await store.commit([
    removeOp('slotPoolItems', poolIds),
    removeOp(
      'routineSlots',
      tree.slots.map((s) => s.id),
    ),
    removeOp('routines', [tree.routine.id]),
  ]);
}

// ── Slots ────────────────────────────────────────────────────────────────────────────────

export async function addSlot(
  store: UserStore,
  tree: RoutineTree,
  muscle: Muscle,
): Promise<string> {
  const id = newId();
  await store.save('routineSlots', [
    {
      id,
      routineId: tree.routine.id,
      muscle,
      label: null,
      minCount: 2,
      maxCount: 3,
      position: nextPosition(tree.slots),
    },
  ]);
  return id;
}

export function updateSlot(
  store: UserStore,
  slot: RoutineSlot,
  changes: Partial<Pick<RoutineSlot, 'muscle' | 'label' | 'minCount' | 'maxCount'>>,
): Promise<void> {
  return store.save('routineSlots', [{ ...slot, ...changes }]);
}

export function removeSlot(store: UserStore, slot: RoutineSlot, pool: PoolItem[]): Promise<void> {
  return store.commit([
    removeOp(
      'slotPoolItems',
      pool.map((p) => p.id),
    ),
    removeOp('routineSlots', [slot.id]),
  ]);
}

export function moveSlot(store: UserStore, tree: RoutineTree, id: string, by: -1 | 1) {
  return store.save('routineSlots', move(tree.slots, id, by));
}

// ── Pools ────────────────────────────────────────────────────────────────────────────────

/**
 * Adds exercises to a slot's pool (ones already in it are skipped). New picks count as "usual"
 * until the slot's minimum is covered, so a fresh slot starts a workout without extra taps.
 */
export function addToPool(
  store: UserStore,
  slot: RoutineSlot,
  pool: PoolItem[],
  exerciseIds: string[],
): Promise<void> {
  const present = new Set(pool.map((p) => p.exerciseId));
  let usual = pool.filter((p) => p.isUsual).length;
  let position = nextPosition(pool);
  const rows = exerciseIds
    .filter((exerciseId) => !present.has(exerciseId))
    .map((exerciseId) => {
      const isUsual = usual < slot.minCount;
      if (isUsual) usual += 1;
      return { id: newId(), slotId: slot.id, exerciseId, isUsual, position: position++ };
    });
  return store.save('slotPoolItems', rows);
}

export function setUsual(store: UserStore, item: PoolItem, isUsual: boolean): Promise<void> {
  return store.save('slotPoolItems', [{ ...item, isUsual }]);
}

export function removeFromPool(store: UserStore, item: PoolItem): Promise<void> {
  return store.remove('slotPoolItems', [item.id]);
}
