import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BearbellDb } from '../db';
import { SyncEngine } from './engine';
import {
  commitWrites,
  type NewRow,
  removeOp,
  saveOp,
  saveRows,
  softDeleteRows,
} from './local-writes';
import { MemoryRemote } from './memory-remote';

const USER = '018f0000-0000-7000-8000-00000000000a';
let dbCount = 0;

/** A clock the test can move forward. */
function testClock(start = '2026-11-30T12:00:00.000Z') {
  let now = Date.parse(start);
  const clock = () => new Date(now);
  clock.advance = (ms: number) => {
    now += ms;
  };
  clock.set = (iso: string) => {
    now = Date.parse(iso);
  };
  return clock;
}

const exercise = (id: string, name = 'Bench Press'): NewRow<'exercises'> => ({
  id,
  name,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  isCustom: false,
  isFavourite: false,
  note: null,
  archivedAt: null,
});

const id = (n: number) => `018f0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

let db: BearbellDb;
let remote: MemoryRemote;
let clock: ReturnType<typeof testClock>;
let engine: SyncEngine;
const ctx = () => ({ db, userId: USER, clock });

beforeEach(() => {
  db = new BearbellDb(`test-${dbCount++}`);
  clock = testClock();
  remote = new MemoryRemote(() => clock().toISOString());
  engine = new SyncEngine(db, remote, { clock, pageSize: 2, onInvalidRow: () => {} });
});

afterEach(async () => {
  await db.delete();
});

describe('push', () => {
  it('uploads queued rows and empties the outbox', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);
    expect(await db.outbox.count()).toBe(1);

    await engine.sync();

    expect(await db.outbox.count()).toBe(0);
    expect(remote.tables.get('exercises')?.get(id(1))?.name).toBe('Bench Press');
    expect(remote.tables.get('exercises')?.get(id(1))?.user_id).toBe(USER);
  });

  it('keeps everything queued while offline, then uploads once back online', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);
    remote.offline = true;

    await expect(engine.sync()).rejects.toThrow('offline');
    expect(engine.getStatus()).toMatchObject({ state: 'error', pending: 1 });

    remote.offline = false;
    await engine.sync();
    expect(await db.outbox.count()).toBe(0);
    expect(engine.getStatus()).toMatchObject({ state: 'idle', pending: 0 });
  });

  it('queues one entry per row however often it is edited offline', async () => {
    for (const name of ['Bench', 'Bench Press', 'Flat Bench Press']) {
      clock.advance(1000);
      await saveRows(ctx(), 'exercises', [exercise(id(1), name)]);
    }
    expect(await db.outbox.count()).toBe(1);
    await engine.sync();
    expect(remote.tables.get('exercises')?.get(id(1))?.name).toBe('Flat Bench Press');
  });

  it('an edit made during the upload stays queued and goes up next time', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1), 'Bench Press')]);
    let edited = false;
    remote.onUpsert = async () => {
      if (edited) return;
      edited = true;
      clock.advance(1000);
      await saveRows(ctx(), 'exercises', [exercise(id(1), 'Incline Bench Press')]);
    };

    await engine.push();
    // The newer edit replaced the in-flight entry, so it was not lost: the next round
    // uploaded it and the server ends up with the latest value.
    expect(await db.outbox.count()).toBe(0);
    expect(remote.upsertLog).toEqual(['exercises', 'exercises']);
    expect(remote.tables.get('exercises')?.get(id(1))?.name).toBe('Incline Bench Press');
  });

  it('uploads parents before children', async () => {
    const started = '2026-11-30T11:00:00.000Z';
    // Saved children-first on purpose.
    await saveRows(ctx(), 'sets', [
      {
        id: id(30),
        sessionExerciseId: id(20),
        position: 0,
        kind: 'working',
        weightKg: 62.5,
        reps: 8,
        completedAt: started,
        source: 'manual',
      },
    ]);
    await saveRows(ctx(), 'sessionExercises', [
      {
        id: id(20),
        sessionId: id(10),
        exerciseId: id(1),
        slotId: null,
        swappedFromExerciseId: null,
        isAddon: false,
        position: 0,
      },
    ]);
    await saveRows(ctx(), 'sessions', [
      {
        id: id(10),
        routineId: null,
        trainingDate: '2026-11-30',
        startedAt: started,
        endedAt: started,
        status: 'finished',
        note: null,
      },
    ]);
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);

    await engine.push();
    expect(remote.upsertLog).toEqual(['exercises', 'sessions', 'sessionExercises', 'sets']);
  });

  it('soft deletes travel to the server', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);
    await engine.sync();
    clock.advance(1000);
    await softDeleteRows(ctx(), 'exercises', [id(1)]);
    await engine.sync();
    expect(remote.tables.get('exercises')?.get(id(1))?.deleted_at).toBe(clock().toISOString());
  });
});

describe('pull', () => {
  it('brings in rows made elsewhere and advances the cursor', async () => {
    clock.advance(1000);
    remote.putFromElsewhere('exercises', {
      ...exercise(id(5), 'Lat Pulldown'),
      userId: USER,
      createdAt: clock().toISOString(),
      clientUpdatedAt: clock().toISOString(),
      deletedAt: null,
    });

    await engine.sync();
    expect((await db.exercises.get(id(5)))?.name).toBe('Lat Pulldown');

    const before = await db.meta.get('cursor:exercises');
    await engine.sync();
    expect(await db.meta.get('cursor:exercises')).toEqual(before);
  });

  it('does not let the server overwrite a change still waiting to upload', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1), 'Mine')]);
    remote.putFromElsewhere('exercises', {
      ...exercise(id(1), 'Theirs'),
      userId: USER,
      createdAt: clock().toISOString(),
      clientUpdatedAt: '2030-01-01T00:00:00.000Z',
      deletedAt: null,
    });
    await engine.pull();
    expect((await db.exercises.get(id(1)))?.name).toBe('Mine');
  });

  it('ignores a server row older than the local copy', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1), 'Newer local')]);
    await db.outbox.clear(); // pretend it was pushed
    remote.putFromElsewhere('exercises', {
      ...exercise(id(1), 'Older remote'),
      userId: USER,
      createdAt: '2026-01-01T00:00:00.000Z',
      clientUpdatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    });
    await engine.pull();
    expect((await db.exercises.get(id(1)))?.name).toBe('Newer local');
  });

  it('does not skip rows that share a timestamp across a page boundary', async () => {
    const sameInstant = '2026-11-30T12:00:05.000Z';
    for (const n of [7, 8, 9]) {
      remote.putFromElsewhere(
        'exercises',
        {
          ...exercise(id(n), `Exercise ${n}`),
          userId: USER,
          createdAt: sameInstant,
          clientUpdatedAt: sameInstant,
          deletedAt: null,
        },
        sameInstant,
      );
    }
    await engine.pull(); // pageSize is 2
    expect(await db.exercises.count()).toBe(3);
  });

  it('skips invalid rows without stopping the pull', async () => {
    const seen: string[] = [];
    engine = new SyncEngine(db, remote, { clock, onInvalidRow: (t) => seen.push(t) });
    remote.putFromElsewhere('exercises', { id: id(1), name: 'Broken', userId: USER });
    remote.putFromElsewhere('exercises', {
      ...exercise(id(2), 'Fine'),
      userId: USER,
      createdAt: clock().toISOString(),
      clientUpdatedAt: clock().toISOString(),
      deletedAt: null,
    });
    await engine.pull();
    expect(seen).toEqual(['exercises']);
    expect((await db.exercises.get(id(2)))?.name).toBe('Fine');
  });
});

describe('local window', () => {
  async function saveSession(sessionId: string, date: string) {
    const at = `${date}T12:00:00.000Z`;
    await saveRows(ctx(), 'sessions', [
      {
        id: sessionId,
        routineId: null,
        trainingDate: date,
        startedAt: at,
        endedAt: at,
        status: 'finished',
        note: null,
      },
    ]);
    await saveRows(ctx(), 'sessionExercises', [
      {
        id: `${sessionId.slice(0, -2)}ee`,
        sessionId,
        exerciseId: id(1),
        slotId: null,
        swappedFromExerciseId: null,
        isAddon: false,
        position: 0,
      },
    ]);
  }

  it('drops synced sessions older than 12 weeks, keeps recent ones', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);
    await saveSession(id(100), '2026-08-01'); // ~17 weeks before 30 Nov
    await saveSession(id(200), '2026-11-20');
    await engine.sync();

    expect(await db.sessions.get(id(100))).toBeUndefined();
    expect(await db.sessionExercises.where('sessionId').equals(id(100)).count()).toBe(0);
    expect(await db.sessions.get(id(200))).toBeDefined();
  });

  it('never drops a session that has not been uploaded yet', async () => {
    await saveSession(id(100), '2026-08-01');
    remote.offline = true;
    await expect(engine.sync()).rejects.toThrow();
    await engine.evict();
    expect(await db.sessions.get(id(100))).toBeDefined();
  });
});

describe('concurrency', () => {
  it('overlapping sync calls share one run', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);
    await Promise.all([engine.sync(), engine.sync(), engine.sync()]);
    expect(remote.upsertLog).toEqual(['exercises']);
  });
});

describe('commitWrites', () => {
  it('saves and removes across tables in one step, all with the same stamp', async () => {
    await saveRows(ctx(), 'exercises', [exercise(id(1))]);
    clock.advance(1_000);
    await commitWrites(ctx(), [
      saveOp('exercises', [exercise(id(2), 'Dip')]),
      removeOp('exercises', [id(1)]),
      saveOp('routines', []), // empty ops are ignored
    ]);
    const [one, two] = await db.exercises.bulkGet([id(1), id(2)]);
    expect(one?.deletedAt).toBe('2026-11-30T12:00:01.000Z');
    expect(two?.clientUpdatedAt).toBe(one?.clientUpdatedAt);
    expect(await db.outbox.count()).toBe(2);
  });

  it('writes nothing when any step fails', async () => {
    const broken = { ...exercise(id(2)), id: undefined as unknown as string };
    await expect(
      commitWrites(ctx(), [saveOp('exercises', [exercise(id(1))]), saveOp('exercises', [broken])]),
    ).rejects.toThrow();
    expect(await db.exercises.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });
});
