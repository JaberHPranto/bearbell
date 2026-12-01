import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { BearbellDb } from './db';

describe('local database upgrade to M6.5 (version 9)', () => {
  it('strips routines of their program and day, and clears old skips and their queued uploads', async () => {
    const name = 'upgrade-v9';
    // The phone as it was before M6.5 (only the stores this upgrade touches).
    const old = new Dexie(name);
    old.version(8).stores({
      routines: 'id, position, programId',
      weekActions: 'id, weekStart, routineId',
      outbox: '++seq, table, [table+rowId]',
    });
    await old.open();
    await old
      .table('routines')
      .put({ id: 'r1', name: 'Legs', programId: 'p1', weekday: 3, position: 0 });
    await old.table('weekActions').put({ id: 'w1', weekStart: '2026-11-30', routineId: 'r1' });
    await old.table('outbox').bulkAdd([
      { table: 'weekActions', rowId: 'w1', queuedAt: 'x' },
      { table: 'routines', rowId: 'r1', queuedAt: 'x' },
    ]);
    old.close();

    const db = new BearbellDb(name);
    await db.open();
    const routine = (await db.routines.get('r1')) as unknown as Record<string, unknown>;
    expect(routine).toMatchObject({ name: 'Legs', isAddon: false });
    expect('programId' in routine || 'weekday' in routine).toBe(false);
    expect(await db.weekActions.count()).toBe(0);
    expect((await db.outbox.toArray()).map((o) => o.table)).toEqual(['routines']);
    await db.delete();
  });
});
