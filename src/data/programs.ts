import type { ProgramKind } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import {
  activeProgram,
  addonsProgram,
  listedPrograms,
  type ProgramLike,
  recordedWeek,
  switchProgram,
  weekRecordNeeded,
} from '@/domain/programs';
import { nextPosition, ordered } from '@/domain/routines';
import { type IsoDate, trainingDate, weekStart } from '@/domain/time';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp, saveOp } from './sync/local-writes';
import type { RowOf } from './sync/tables';

export type Program = RowOf<'programs'>;
export type ProgramWeek = RowOf<'programWeeks'>;

export type Programs = {
  /** Programs to pick from, in saved order. */
  listed: Program[];
  active: Program | undefined;
  /** The hidden program holding the add-on routine. */
  addons: Program | undefined;
};

export function usePrograms(): Programs | undefined {
  const { db } = useStore();
  const rows = useLiveQuery(() => db.programs.toArray(), [db]);
  return useMemo(
    () =>
      rows && {
        listed: listedPrograms(rows),
        active: activeProgram(rows),
        addons: addonsProgram(rows),
      },
    [rows],
  );
}

export const currentWeekStart = (now = new Date()): IsoDate => weekStart(trainingDate(now));

// ── The week's record (which program and goal applied) ────────────────────────────────────

/** Rows that record the active program and goal for this week, if they aren't recorded yet. */
async function weekRecordOps(store: StoreForWeeks, active: ProgramLike, week: IsoDate) {
  const weeks = await store.db.programWeeks.toArray();
  if (!weekRecordNeeded(weeks, week, active)) return [];
  const existing = recordedWeek(weeks, week);
  return [
    saveOp('programWeeks', [
      {
        id: existing?.id ?? newId(),
        weekStart: week,
        programId: active.id,
        goal: active.daysPerWeek,
      },
    ]),
  ];
}

/** Makes sure this week has its record; cheap to call on every start of the Today screen. */
export async function ensureWeekRecord(store: StoreForWeeks, now = new Date()): Promise<void> {
  const active = activeProgram(await store.db.programs.toArray());
  if (!active) return;
  await store.commit(await weekRecordOps(store, active, currentWeekStart(now)));
}

// ── Programs ─────────────────────────────────────────────────────────────────────────────

/** What the week record needs from the store. */
type StoreForWeeks = Pick<UserStore, 'db' | 'commit'>;

export type ProgramInput = {
  name: string;
  kind: Exclude<ProgramKind, 'addons'>;
  daysPerWeek: number;
};

/** Creates a program; the very first one becomes active. */
export async function createProgram(store: UserStore, input: ProgramInput): Promise<string> {
  const all = await store.db.programs.toArray();
  const listed = listedPrograms(all);
  const id = newId();
  await store.commit([
    saveOp('programs', [
      {
        id,
        name: input.name.trim(),
        kind: input.kind,
        daysPerWeek: input.daysPerWeek,
        isActive: listed.length === 0,
        position: nextPosition(listed),
      },
    ]),
  ]);
  if (listed.length === 0) await ensureWeekRecord(store);
  return id;
}

/** A copy of a program with its routines, slots and pools; handy for a 4-day variant. */
export async function duplicateProgram(
  store: UserStore,
  source: Program,
  name: string,
): Promise<string> {
  const { db } = store;
  const listed = listedPrograms(await db.programs.toArray());
  const routines = ordered(await db.routines.where('programId').equals(source.id).toArray());
  const slots = ordered(
    await db.routineSlots
      .where('routineId')
      .anyOf(routines.map((r) => r.id))
      .toArray(),
  );
  const pool = ordered(
    await db.slotPoolItems
      .where('slotId')
      .anyOf(slots.map((s) => s.id))
      .toArray(),
  );

  const programId = newId();
  const routineIds = new Map(routines.map((r) => [r.id, newId()]));
  const slotIds = new Map(slots.map((s) => [s.id, newId()]));

  await store.commit([
    saveOp('programs', [
      {
        id: programId,
        name: name.trim(),
        kind: source.kind,
        daysPerWeek: source.daysPerWeek,
        isActive: false,
        position: nextPosition(listed),
      },
    ]),
    saveOp(
      'routines',
      routines.map((r) => ({
        id: routineIds.get(r.id) ?? newId(),
        programId,
        name: r.name,
        weekday: r.weekday,
        position: r.position,
        note: r.note,
      })),
    ),
    saveOp(
      'routineSlots',
      slots.map((s) => ({
        id: slotIds.get(s.id) ?? newId(),
        routineId: routineIds.get(s.routineId) ?? s.routineId,
        muscle: s.muscle,
        label: s.label,
        minCount: s.minCount,
        maxCount: s.maxCount,
        position: s.position,
      })),
    ),
    saveOp(
      'slotPoolItems',
      pool.map((p) => ({
        id: newId(),
        slotId: slotIds.get(p.slotId) ?? p.slotId,
        exerciseId: p.exerciseId,
        isUsual: p.isUsual,
        position: p.position,
      })),
    ),
  ]);
  return programId;
}

export async function updateProgram(
  store: UserStore,
  program: Program,
  changes: Partial<Pick<Program, 'name' | 'daysPerWeek'>>,
): Promise<void> {
  await store.save('programs', [{ ...program, ...changes }]);
  if (program.isActive && changes.daysPerWeek !== undefined) await ensureWeekRecord(store);
}

/** One tap: the chosen program becomes active, and this week follows it. */
export async function activateProgram(store: UserStore, targetId: string): Promise<void> {
  const all = await store.db.programs.toArray();
  const target = listedPrograms(all).find((p) => p.id === targetId);
  if (!target) return;
  await store.commit([
    saveOp('programs', switchProgram(all, targetId)),
    ...(await weekRecordOps(store, target, currentWeekStart())),
  ]);
}

/** Deletes a program with its routines, slots and pools. The active program can't be deleted. */
export async function deleteProgram(store: UserStore, program: Program): Promise<void> {
  if (program.isActive) throw new Error('Switch to another program before deleting this one');
  const { db } = store;
  const routines = await db.routines.where('programId').equals(program.id).toArray();
  const slots = await db.routineSlots
    .where('routineId')
    .anyOf(routines.map((r) => r.id))
    .toArray();
  const pool = await db.slotPoolItems
    .where('slotId')
    .anyOf(slots.map((s) => s.id))
    .toArray();
  const actions = await db.weekActions
    .where('routineId')
    .anyOf(routines.map((r) => r.id))
    .toArray();
  await store.commit([
    removeOp(
      'slotPoolItems',
      pool.map((p) => p.id),
    ),
    removeOp(
      'weekActions',
      actions.map((a) => a.id),
    ),
    removeOp(
      'routineSlots',
      slots.map((s) => s.id),
    ),
    removeOp(
      'routines',
      routines.map((r) => r.id),
    ),
    removeOp('programs', [program.id]),
  ]);
}
