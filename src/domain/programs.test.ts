import { describe, expect, it } from 'vitest';
import {
  activeProgram,
  addonsProgram,
  listedPrograms,
  type ProgramLike,
  recordedWeek,
  switchProgram,
  weekRecordNeeded,
} from './programs';
import type { IsoDate } from './time';

const program = (id: string, over: Partial<ProgramLike> = {}): ProgramLike => ({
  id,
  name: id,
  kind: 'split',
  daysPerWeek: 5,
  isActive: false,
  position: 0,
  clientUpdatedAt: '2026-11-01T00:00:00.000Z',
  deletedAt: null,
  ...over,
});

const MONDAY = '2026-11-30' as IsoDate;

describe('programs', () => {
  it('lists live programs in order and hides the add-ons program', () => {
    const list = listedPrograms([
      program('b', { position: 1 }),
      program('a', { position: 0 }),
      program('gone', { deletedAt: '2026-11-02T00:00:00Z' }),
      program('addons', { kind: 'addons', daysPerWeek: 0 }),
    ]);
    expect(list.map((p) => p.id)).toEqual(['a', 'b']);
    expect(addonsProgram([program('addons', { kind: 'addons', daysPerWeek: 0 })])?.id).toBe(
      'addons',
    );
  });

  it('takes the most recently changed when two are marked active', () => {
    const active = activeProgram([
      program('old', { isActive: true, clientUpdatedAt: '2026-11-10T00:00:00Z' }),
      program('new', { isActive: true, clientUpdatedAt: '2026-11-20T00:00:00Z' }),
    ]);
    expect(active?.id).toBe('new');
    expect(activeProgram([program('x')])).toBeUndefined();
  });

  it('switching changes only the two programs involved', () => {
    const all = [
      program('five', { isActive: true }),
      program('four'),
      program('three'),
      program('addons', { kind: 'addons', daysPerWeek: 0, isActive: false }),
    ];
    expect(switchProgram(all, 'four').map((p) => [p.id, p.isActive])).toEqual([
      ['five', false],
      ['four', true],
    ]);
    expect(switchProgram(all, 'five')).toEqual([]);
  });
});

describe('week records', () => {
  const week = (over: Partial<Parameters<typeof recordedWeek>[0][number]> = {}) => ({
    weekStart: MONDAY,
    programId: 'five',
    goal: 5,
    clientUpdatedAt: '2026-11-30T01:00:00Z',
    deletedAt: null,
    ...over,
  });

  it('finds the latest record for a week', () => {
    const found = recordedWeek(
      [week({ programId: 'a' }), week({ programId: 'b', clientUpdatedAt: '2026-12-01T00:00:00Z' })],
      MONDAY,
    );
    expect(found?.programId).toBe('b');
    expect(recordedWeek([week({ weekStart: '2026-11-23' })], MONDAY)).toBeUndefined();
  });

  it('needs a write when missing, or when the program or goal moved on', () => {
    const five = { id: 'five', daysPerWeek: 5 };
    expect(weekRecordNeeded([], MONDAY, five)).toBe(true);
    expect(weekRecordNeeded([week()], MONDAY, five)).toBe(false);
    expect(weekRecordNeeded([week()], MONDAY, { id: 'four', daysPerWeek: 4 })).toBe(true);
    expect(weekRecordNeeded([week()], MONDAY, { id: 'five', daysPerWeek: 4 })).toBe(true);
  });
});
