import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { goalStreak, levelFor, totalXp } from '../domain/xp';
import { BearbellDb } from './db';
import { commitWrites, saveOp, type WriteOp } from './sync/local-writes';
import { cleanDayXp, deletedWorkoutXp, workoutXp } from './xp';

const USER = '018f0000-0000-7000-8000-00000000000a';
let n = 0;
let db: BearbellDb;
const commit = (ops: WriteOp[]) => commitWrites({ db, userId: USER }, ops);
const live = async () => (await db.xpEvents.toArray()).filter((e) => e.deletedAt === null);
const total = async () => totalXp(await live());

const id = (i: number) => `018f0000-0000-7000-8000-${String(i).padStart(12, '0')}`;
function session(i: number, trainingDate: string) {
  return {
    id: id(i),
    routineId: null,
    trainingDate,
    startedAt: `${trainingDate}T05:00:00.000Z`,
    endedAt: `${trainingDate}T06:00:00.000Z`,
    status: 'finished' as const,
    note: null,
  };
}
/** Saves the session like finishing does, with its XP in the same batch. */
async function finish(i: number, date: string, prIds: string[] = []) {
  const s = session(i, date);
  const xp = await workoutXp(db, s, prIds);
  await commit([saveOp('sessions', [s]), ...xp.ops]);
  return xp;
}

beforeEach(async () => {
  db = new BearbellDb(`xp-${n++}`);
  await commit([
    saveOp('programs', [
      {
        id: id(900),
        name: '3-day',
        kind: 'full_body',
        daysPerWeek: 3,
        isActive: true,
        position: 0,
      },
    ]),
  ]);
});
afterEach(async () => {
  await db.delete();
});

describe('workout xp', () => {
  it('pays 100 for a workout and 25 for each record, three at most', async () => {
    const xp = await finish(1, '2026-11-23', ['r1', 'r2', 'r3', 'r4']);
    expect(xp.gained).toBe(100 + 3 * 25);
    expect(await total()).toBe(175);
  });

  it('pays the goal bonus once, on the workout that reaches the goal', async () => {
    expect((await finish(1, '2026-11-23')).goalWeek).toBe(false);
    expect((await finish(2, '2026-11-24')).goalWeek).toBe(false);
    const third = await finish(3, '2026-11-26');
    expect(third.goalWeek).toBe(true);
    expect(third.gained).toBe(100 + 150);
    // A Saturday extra earns the workout but not a second bonus.
    expect((await finish(4, '2026-11-28')).gained).toBe(100);
    expect(
      goalStreak(
        (await live()).filter((e) => e.source === 'goal_week').map((e) => e.refId),
        '2026-11-28' as never,
      ),
    ).toMatchObject({ current: 1 });
  });

  it('is safe to run twice for the same workout', async () => {
    await finish(1, '2026-11-23');
    const again = await finish(1, '2026-11-23');
    expect(again.gained).toBe(0);
    expect(await total()).toBe(100);
  });

  it('reports the level before and after', async () => {
    const first = await finish(1, '2026-11-23');
    expect(first.level.from.level).toBe(1);
    await commit([
      saveOp('xpEvents', [
        { id: id(800), source: 'badge', refId: 'x', amount: 450, at: '2026-11-23T00:00:00.000Z' },
      ]),
    ]);
    const next = await finish(2, '2026-11-24');
    expect(next.level.from).toEqual(levelFor(550));
    expect(next.level.to.level).toBe(2);
  });
});

describe('deleting a workout', () => {
  it('takes back its XP and the goal bonus when the week falls below the goal', async () => {
    await finish(1, '2026-11-23');
    await finish(2, '2026-11-24', ['r1']);
    await finish(3, '2026-11-26');
    expect(await total()).toBe(300 + 25 + 150);
    const doomed = session(3, '2026-11-26');
    await commit([
      saveOp('sessions', [{ ...doomed, deletedAt: '2026-11-27T00:00:00.000Z' }]),
      ...(await deletedWorkoutXp(db, doomed, [])),
    ]);
    expect(await total()).toBe(200 + 25);
  });

  it('keeps the bonus while the week still reaches the goal', async () => {
    for (const [i, d] of [
      [1, '2026-11-23'],
      [2, '2026-11-24'],
      [3, '2026-11-26'],
      [4, '2026-11-28'],
    ] as const)
      await finish(i, d);
    const extra = session(4, '2026-11-28');
    await commit([
      saveOp('sessions', [{ ...extra, deletedAt: '2026-11-29T00:00:00.000Z' }]),
      ...(await deletedWorkoutXp(db, extra, [])),
    ]);
    expect((await live()).some((e) => e.source === 'goal_week')).toBe(true);
  });
});

describe('clean days', () => {
  it('pays 10 once, and takes it back when the answer changes', async () => {
    const at = '2026-11-25T03:00:00.000Z';
    await commit(await cleanDayXp(db, '2026-11-24', true, at));
    await commit(await cleanDayXp(db, '2026-11-24', true, at));
    expect(await total()).toBe(10);
    await commit(await cleanDayXp(db, '2026-11-24', false, at));
    expect(await total()).toBe(0);
  });
});
