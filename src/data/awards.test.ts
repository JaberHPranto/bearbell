import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkAwards } from './awards';
import { BearbellDb } from './db';
import { commitWrites, saveOp, type WriteOp } from './sync/local-writes';

const USER = '018f0000-0000-7000-8000-00000000000a';
let n = 0;
let db: BearbellDb;
const commit = (ops: WriteOp[]) => commitWrites({ db, userId: USER }, ops);
const store = () => ({ db, commit });
const id = (i: number) => `018f0000-0000-7000-8000-${String(i).padStart(12, '0')}`;
const live = async () => (await db.awards.toArray()).filter((a) => a.deletedAt === null);

beforeEach(() => {
  db = new BearbellDb(`awards-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

/** A finished workout with one working set, saved the way finishing does. */
async function workout(
  i: number,
  date: string,
  kg: number,
  reps: number,
  source: 'manual' | 'voice' = 'manual',
) {
  await commit([
    saveOp('sessions', [
      {
        id: id(i),
        routineId: null,
        trainingDate: date,
        startedAt: `${date}T05:00:00.000Z`,
        endedAt: `${date}T06:00:00.000Z`,
        status: 'finished',
        note: null,
      },
    ]),
    saveOp('exercises', [
      {
        id: id(500),
        name: 'Bench Press',
        equipment: 'barbell',
        primaryMuscle: 'chest',
        secondaryMuscles: [],
        isCustom: false,
        archivedAt: null,
        notes: null,
      } as never,
    ]),
    saveOp('sessionExercises', [
      {
        id: id(100 + i),
        sessionId: id(i),
        exerciseId: id(500),
        slotId: null,
        swappedFromExerciseId: null,
        isAddon: false,
        position: 0,
      },
    ]),
    saveOp('sets', [
      {
        id: id(200 + i),
        sessionExerciseId: id(100 + i),
        position: 0,
        kind: 'working',
        weightKg: kg,
        reps,
        completedAt: `${date}T05:30:00.000Z`,
        source,
      },
    ]),
  ]);
}

describe('checkAwards', () => {
  it('earns nothing with nothing', async () => {
    expect(await checkAwards(store())).toEqual({ earned: [], xp: 0 });
  });

  it('writes lifetime stats, awards and their XP, once', async () => {
    await workout(1, '2026-11-23', 100, 10);
    const first = await checkAwards(store());
    expect(first.earned.map((a) => a.code).sort()).toEqual(
      ['first-rep', 'lifted-1000', 'workouts-1'].sort(),
    );
    // two bronze medals (25 each) and one badge (50)
    expect(first.xp).toBe(100);
    expect((await db.sessionStats.toArray())[0]).toMatchObject({
      sets: 1,
      volumeKg: 1000,
      durationSec: 3600,
    });
    expect(
      (await db.xpEvents.toArray()).filter((e) => e.source === 'medal' || e.source === 'badge'),
    ).toHaveLength(3);

    const again = await checkAwards(store());
    expect(again).toEqual({ earned: [], xp: 0 });
    expect(await live()).toHaveLength(3);
  });

  it('keeps an award after its workout is deleted', async () => {
    await workout(1, '2026-11-23', 100, 10);
    await checkAwards(store());
    await commit([
      saveOp('sessions', [
        {
          id: id(1),
          routineId: null,
          trainingDate: '2026-11-23',
          startedAt: '2026-11-23T05:00:00.000Z',
          endedAt: '2026-11-23T06:00:00.000Z',
          status: 'finished',
          note: null,
          deletedAt: '2026-11-24T00:00:00.000Z',
        },
      ]),
    ]);
    await checkAwards(store());
    expect(await live()).toHaveLength(3);
  });

  it('writes the stats row for a voice-logged workout', async () => {
    await workout(1, '2026-11-23', 50, 5, 'voice');
    await checkAwards(store());
    const stats = await db.sessionStats.toArray();
    expect(stats).toHaveLength(1);
  });
});
