import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@db/seed/templates';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import {
  activeProgram,
  listedPrograms,
  type ProgramLike,
  recordedWeek,
  switchProgram,
  weekRecordNeeded,
} from '@/domain/programs';
import { nextPosition } from '@/domain/routines';
import { type IsoDate, trainingDate, weekStart } from '@/domain/time';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp, saveOp } from './sync/local-writes';
import type { RowOf } from './sync/tables';
import { templateOps } from './templates';

export type Program = RowOf<'programs'>;
export type ProgramWeek = RowOf<'programWeeks'>;

export type ProgramDay = RowOf<'programDays'>;

export type Programs = {
  /** Programs to pick from, in saved order. */
  listed: Program[];
  active: Program | undefined;
};

export function usePrograms(): Programs | undefined {
  const { db } = useStore();
  const rows = useLiveQuery(() => db.programs.toArray(), [db]);
  return useMemo(
    () =>
      rows && {
        listed: listedPrograms(rows),
        active: activeProgram(rows),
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

// ── A program's week ─────────────────────────────────────────────────────────────────────

const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null);

/** A program's live days (one per weekday at most), Monday first. */
export async function loadProgramDays(
  db: UserStore['db'],
  programId: string,
): Promise<ProgramDay[]> {
  const rows = live(await db.programDays.where('programId').equals(programId).toArray());
  // Two phones could each place a routine on the same day offline; the later edit wins.
  const byDay = new Map<number, ProgramDay>();
  for (const row of rows.sort((a, b) => a.clientUpdatedAt.localeCompare(b.clientUpdatedAt))) {
    byDay.set(row.weekday, row);
  }
  return [...byDay.values()].sort((a, b) => a.weekday - b.weekday);
}

export function useProgramDays(programId: string | undefined): ProgramDay[] | undefined {
  const { db } = useStore();
  return useLiveQuery(
    async () => (programId ? loadProgramDays(db, programId) : []),
    [db, programId],
  );
}

/** Places a routine on a day, replacing what was there; null makes the day rest. */
export async function setProgramDay(
  store: UserStore,
  programId: string,
  weekday: number,
  routineId: string | null,
): Promise<void> {
  const rows = live(
    await store.db.programDays.where('programId').equals(programId).toArray(),
  ).filter((d) => d.weekday === weekday);
  const [keep, ...extra] = rows;
  if (routineId === null) {
    await store.commit([
      removeOp(
        'programDays',
        rows.map((d) => d.id),
      ),
    ]);
    return;
  }
  await store.commit([
    saveOp('programDays', [
      keep ? { ...keep, routineId } : { id: newId(), programId, weekday, routineId },
    ]),
    removeOp(
      'programDays',
      extra.map((d) => d.id),
    ),
  ]);
}

// ── Programs ─────────────────────────────────────────────────────────────────────────────

/** What the week record needs from the store. */
type StoreForWeeks = Pick<UserStore, 'db' | 'commit'>;

export type ProgramInput = {
  name: string;
  daysPerWeek: number;
  template: ProgramTemplate['id'];
};

export const templateById = (id: ProgramTemplate['id']) =>
  PROGRAM_TEMPLATES.find((t) => t.id === id) ?? PROGRAM_TEMPLATES[0];

/** Creates a program from a template; the very first one becomes active. */
export async function createProgram(
  store: Pick<UserStore, 'db' | 'commit'>,
  input: ProgramInput,
): Promise<string> {
  const listed = listedPrograms(await store.db.programs.toArray());
  const id = newId();
  const template = templateById(input.template);
  await store.commit([
    saveOp('programs', [
      {
        id,
        name: input.name.trim(),
        kind: 'split',
        daysPerWeek: input.daysPerWeek,
        isActive: listed.length === 0,
        position: nextPosition(listed),
      },
    ]),
    ...(template ? await templateOps(store.db, template, id) : []),
  ]);
  if (listed.length === 0) await ensureWeekRecord(store);
  return id;
}

/** A copy of a program's week. Routines are shared, not copied (edit one, both follow). */
export async function duplicateProgram(
  store: UserStore,
  source: Program,
  name: string,
): Promise<string> {
  const listed = listedPrograms(await store.db.programs.toArray());
  const days = await loadProgramDays(store.db, source.id);
  const programId = newId();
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
      'programDays',
      days.map((d) => ({ id: newId(), programId, weekday: d.weekday, routineId: d.routineId })),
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

/** Deletes a program and its week. Its routines stay in the library. Not the active one. */
export async function deleteProgram(store: UserStore, program: Program): Promise<void> {
  if (program.isActive) throw new Error('Switch to another program before deleting this one');
  const days = live(await store.db.programDays.where('programId').equals(program.id).toArray());
  await store.commit([
    removeOp(
      'programDays',
      days.map((d) => d.id),
    ),
    removeOp('programs', [program.id]),
  ]);
}
