import type { ProgramKind } from '@shared/vocab.ts';
import type { IsoDate } from './time';

export type ProgramLike = {
  id: string;
  name: string;
  kind: ProgramKind;
  daysPerWeek: number;
  isActive: boolean;
  position: number;
  clientUpdatedAt: string;
  deletedAt: string | null;
};

const live = <P extends ProgramLike>(programs: readonly P[]) =>
  programs.filter((p) => p.deletedAt === null);

/** Programs Pranto can pick from: live, in saved order (old add-ons programs are left out). */
export function listedPrograms<P extends ProgramLike>(programs: readonly P[]): P[] {
  return live(programs)
    .filter((p) => p.kind !== 'addons')
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
}

/**
 * The active program. Switching writes both programs together, but if two phones ever left
 * two marked active, the most recently changed one wins so every screen agrees.
 */
export function activeProgram<P extends ProgramLike>(programs: readonly P[]): P | undefined {
  return listedPrograms(programs)
    .filter((p) => p.isActive)
    .sort((a, b) => b.clientUpdatedAt.localeCompare(a.clientUpdatedAt))[0];
}

/** Rows to save so `targetId` is the only active program (only the ones that change). */
export function switchProgram<P extends ProgramLike>(
  programs: readonly P[],
  targetId: string,
): P[] {
  return listedPrograms(programs).flatMap((p) => {
    const shouldBeActive = p.id === targetId;
    return p.isActive === shouldBeActive ? [] : [{ ...p, isActive: shouldBeActive }];
  });
}

export type ProgramWeekLike = {
  weekStart: string;
  programId: string | null;
  goal: number;
  clientUpdatedAt: string;
  deletedAt: string | null;
};

/** The program and goal recorded for a week; the latest change wins if there are two rows. */
export function recordedWeek<W extends ProgramWeekLike>(
  weeks: readonly W[],
  weekStart: IsoDate,
): W | undefined {
  return weeks
    .filter((w) => w.deletedAt === null && w.weekStart === weekStart)
    .sort((a, b) => b.clientUpdatedAt.localeCompare(a.clientUpdatedAt))[0];
}

/**
 * Whether this week's record needs writing: there's none yet, or the active program or its
 * goal changed since it was written (switching mid-week moves the week to the new program).
 */
export function weekRecordNeeded(
  weeks: readonly ProgramWeekLike[],
  weekStart: IsoDate,
  active: Pick<ProgramLike, 'id' | 'daysPerWeek'>,
): boolean {
  const recorded = recordedWeek(weeks, weekStart);
  return !recorded || recorded.programId !== active.id || recorded.goal !== active.daysPerWeek;
}
