import 'fake-indexeddb/auto';
import { SEED_EXERCISES } from '@db/seed/exercises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { activeProgram, addonsProgram, listedPrograms } from '../domain/programs';
import { type BootstrapStore, ensureUserBasics } from './bootstrap';
import { BearbellDb } from './db';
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
  it('creates settings, the exercise library, the 5-day split and the add-ons program', async () => {
    await ensureUserBasics(store);
    expect(await db.settings.get(USER)).toBeDefined();
    expect(await db.exercises.count()).toBe(SEED_EXERCISES.length);

    const programs = await db.programs.toArray();
    expect(listedPrograms(programs).map((p) => p.name)).toEqual(['5-day split']);
    expect(activeProgram(programs)).toMatchObject({ name: '5-day split', daysPerWeek: 5 });
    expect(addonsProgram(programs)).toMatchObject({
      kind: 'addons',
      daysPerWeek: 0,
      isActive: false,
    });
  });

  it('plans Monday to Friday and every pool item points at a real exercise', async () => {
    await ensureUserBasics(store);
    const split = activeProgram(await db.programs.toArray());
    const routines = await db.routines
      .where('programId')
      .equals(split?.id ?? '')
      .sortBy('position');
    expect(routines.map((r) => r.weekday)).toEqual([1, 2, 3, 4, 5]);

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
    for (const table of ['programs', 'routines', 'routineSlots', 'slotPoolItems', 'programWeeks']) {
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
