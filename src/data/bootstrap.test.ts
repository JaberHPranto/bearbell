import 'fake-indexeddb/auto';
import { SEED_EXERCISES } from '@db/seed/exercises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { activeProgram, listedPrograms } from '../domain/programs';
import { type BootstrapStore, ensureUserBasics } from './bootstrap';
import { BearbellDb } from './db';
import { createProgram } from './programs';
import { commitWrites, saveOp, saveRows } from './sync/local-writes';

const USER = '018f0000-0000-7000-8000-00000000000a';
let n = 0;
let db: BearbellDb;
let store: BootstrapStore;

beforeEach(() => {
  db = new BearbellDb(`bootstrap-${n++}`);
  store = {
    db,
    userId: USER,
    save: (table, rows) => saveRows({ db, userId: USER }, table, rows),
    commit: (ops) => commitWrites({ db, userId: USER }, ops),
  };
});

afterEach(async () => {
  await db.delete();
});

describe('first-run setup', () => {
  it('creates settings, the exercise library, the 5-day split and the add-on list', async () => {
    await ensureUserBasics(store);
    expect(await db.settings.get(USER)).toBeDefined();
    expect(await db.exercises.count()).toBe(SEED_EXERCISES.length);

    const programs = await db.programs.toArray();
    expect(listedPrograms(programs).map((p) => p.name)).toEqual(['5-day split']);
    expect(activeProgram(programs)).toMatchObject({ name: '5-day split', daysPerWeek: 5 });
    const addons = (await db.routines.toArray()).filter((r) => r.isAddon);
    expect(addons.map((r) => r.name)).toEqual(['Add-ons']);
  });

  it('plans Monday to Friday and every pool item points at a real exercise', async () => {
    await ensureUserBasics(store);
    const split = activeProgram(await db.programs.toArray());
    const days = (
      await db.programDays
        .where('programId')
        .equals(split?.id ?? '')
        .toArray()
    ).sort((a, b) => a.weekday - b.weekday);
    expect(days.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5]);
    const names = new Map((await db.routines.toArray()).map((r) => [r.id, r.name]));
    expect(days.map((d) => names.get(d.routineId))).toEqual([
      'Chest · Biceps · Side delts',
      'Back · Triceps · Rear delts',
      'Legs',
      'Arms',
      'Chest · Back',
    ]);

    const known = new Set((await db.exercises.toArray()).map((e) => e.id));
    const pool = await db.slotPoolItems.toArray();
    expect(pool.length).toBeGreaterThan(50);
    expect(pool.every((p) => known.has(p.exerciseId))).toBe(true);
  });

  it('records this week against the active program and goal', async () => {
    await ensureUserBasics(store);
    const split = activeProgram(await db.programs.toArray());
    const weeks = await db.programWeeks.toArray();
    expect(weeks).toHaveLength(1);
    expect(weeks[0]).toMatchObject({ programId: split?.id, goal: 5 });
  });

  it('queues everything for upload, parents before children', async () => {
    await ensureUserBasics(store);
    const queued = new Set((await db.outbox.toArray()).map((o) => o.table));
    for (const table of [
      'programs',
      'routines',
      'routineSlots',
      'slotPoolItems',
      'programDays',
      'programWeeks',
    ]) {
      expect(queued.has(table as never), table).toBe(true);
    }
  });

  it('does nothing the second time, and never re-seeds programs that were deleted', async () => {
    await ensureUserBasics(store);
    const before = await db.programs.count();
    await ensureUserBasics(store);
    expect(await db.programs.count()).toBe(before);

    await db.programs.clear(); // e.g. both deleted and purged elsewhere
    await ensureUserBasics(store);
    expect(await db.programs.count()).toBe(0);
  });

  it('leaves an account that already has programs alone', async () => {
    await store.commit([
      saveOp('programs', [
        {
          id: '018f0000-0000-7000-8000-0000000000cc',
          name: 'Mine',
          kind: 'split',
          daysPerWeek: 4,
          isActive: true,
          position: 0,
        },
      ]),
    ]);
    await ensureUserBasics(store);
    expect(listedPrograms(await db.programs.toArray()).map((p) => p.name)).toEqual(['Mine']);
  });
});

describe('templates', () => {
  it('reuse a library routine with the same name instead of copying it', async () => {
    await ensureUserBasics(store);
    const before = await db.routines.count();
    const ppl = await createProgram(store, {
      name: 'PPL',
      daysPerWeek: 3,
      template: 'push-pull-legs',
    });
    const days = await db.programDays.where('programId').equals(ppl).toArray();
    const names = new Map((await db.routines.toArray()).map((r) => [r.id, r.name]));
    expect(days.map((d) => names.get(d.routineId)).sort()).toEqual(['Legs', 'Pull', 'Push']);
    // Push and Pull are new; Legs is the 5-day split's own routine.
    expect(await db.routines.count()).toBe(before + 2);
    const legs = days.find((d) => names.get(d.routineId) === 'Legs')?.routineId;
    const splitLegs = (await db.programDays.toArray()).filter((d) => d.routineId === legs);
    expect(splitLegs).toHaveLength(2);
  });

  it('places one routine on several days (Full body Mon, Wed, Fri)', async () => {
    const id = await createProgram(store, { name: 'FB', daysPerWeek: 3, template: 'full-body' });
    const days = await db.programDays.where('programId').equals(id).toArray();
    expect(days.map((d) => d.weekday).sort()).toEqual([1, 3, 5]);
    expect(new Set(days.map((d) => d.routineId)).size).toBe(1);
  });
});
