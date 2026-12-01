import type { Muscle } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { move, nextPosition, ordered } from '@/domain/routines';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp, saveOp } from './sync/local-writes';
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

/** The routine library (not the add-on list) in list order, each with its slots. */
export function useRoutineLibrary(): RoutineSummary[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const routines = ordered(await db.routines.toArray()).filter((r) => !r.isAddon);
    const slots = ordered(
      await db.routineSlots
        .where('routineId')
        .anyOf(routines.map((r) => r.id))
        .toArray(),
    );
    return routines.map((routine) => ({
      routine,
      slots: slots.filter((s) => s.routineId === routine.id),
    }));
  }, [db]);
}

/** The add-on list (shrugs, abs, forearms), if there is one. */
export function useAddonRoutine(): RoutineSummary | null | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const routine = ordered(await db.routines.toArray()).find((r) => r.isAddon);
    if (!routine) return null;
    const slots = ordered(await db.routineSlots.where('routineId').equals(routine.id).toArray());
    return { routine, slots };
  }, [db]);
}

/** Where a routine is planned: program name and weekday, for each place it sits. */
export type RoutineUse = {
  programId: string;
  programName: string;
  weekday: number;
  active: boolean;
};

export function useRoutineUsage(): Map<string, RoutineUse[]> | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const programs = new Map(
      (await db.programs.toArray())
        .filter((p) => p.deletedAt === null && p.kind !== 'addons')
        .map((p) => [p.id, p]),
    );
    const usage = new Map<string, RoutineUse[]>();
    const days = (await db.programDays.toArray())
      .filter((d) => d.deletedAt === null && programs.has(d.programId))
      .sort((a, b) => a.weekday - b.weekday);
    for (const d of days) {
      const program = programs.get(d.programId);
      if (!program) continue;
      const list = usage.get(d.routineId) ?? [];
      list.push({
        programId: program.id,
        programName: program.name,
        weekday: d.weekday,
        active: program.isActive,
      });
      usage.set(d.routineId, list);
    }
    return usage;
  }, [db]);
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

/** Adds a routine to the library (no day yet). */
export async function createRoutine(store: UserStore, name: string): Promise<string> {
  const id = newId();
  const existing = ordered(await store.db.routines.toArray());
  await store.save('routines', [
    { id, name: name.trim(), position: nextPosition(existing), note: null, isAddon: false },
  ]);
  return id;
}

/** A copy with its own slots and pools ("Chest B"), placed nowhere yet. */
export async function duplicateRoutine(
  store: UserStore,
  tree: RoutineTree,
  name: string,
): Promise<string> {
  const id = newId();
  const existing = ordered(await store.db.routines.toArray());
  const slotIds = new Map(tree.slots.map((s) => [s.id, newId()]));
  await store.commit([
    saveOp('routines', [
      {
        id,
        name: name.trim(),
        position: nextPosition(existing),
        note: tree.routine.note,
        isAddon: false,
      },
    ]),
    saveOp(
      'routineSlots',
      tree.slots.map((s) => ({ ...pickSlot(s), id: slotIds.get(s.id) ?? newId(), routineId: id })),
    ),
    saveOp(
      'slotPoolItems',
      [...tree.pools.values()].flat().map((p) => ({
        id: newId(),
        slotId: slotIds.get(p.slotId) ?? p.slotId,
        exerciseId: p.exerciseId,
        isUsual: p.isUsual,
        position: p.position,
      })),
    ),
  ]);
  return id;
}

const pickSlot = (s: RoutineSlot) => ({
  muscle: s.muscle,
  label: s.label,
  minCount: s.minCount,
  maxCount: s.maxCount,
  position: s.position,
});

export function updateRoutine(
  store: UserStore,
  routine: Routine,
  changes: Partial<Pick<Routine, 'name' | 'note'>>,
): Promise<void> {
  return store.save('routines', [{ ...routine, ...changes }]);
}

/**
 * Soft-deletes the routine with its slots and pools, and takes it off every program day it was
 * on (those days become rest). Past sessions keep their data.
 */
export async function deleteRoutine(store: UserStore, tree: RoutineTree): Promise<void> {
  const poolIds = [...tree.pools.values()].flat().map((p) => p.id);
  const days = (await store.db.programDays.where('routineId').equals(tree.routine.id).toArray())
    .filter((d) => d.deletedAt === null)
    .map((d) => d.id);
  await store.commit([
    removeOp('programDays', days),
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
