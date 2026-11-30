import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BearbellDb } from './db';
import { commitWrites, saveOp } from './sync/local-writes';

const askAi = vi.fn();
vi.mock('./ai', () => ({
  askAi: (...args: unknown[]) => askAi(...args),
  AI_ERROR_TEXT: { failed: "The AI didn't give a usable answer.", budget: 'Budget used up.' },
  useAiSettings: () => undefined,
}));
vi.mock('./supabase', () => ({ supabase: {} }));

const { writeRecap } = await import('./recap');

const USER = '018f0000-0000-7000-8000-00000000000a';
const WEEK = '2026-11-30' as never;
const id = (n: number) => `018f0000-0000-7000-8000-${String(n).padStart(12, '0')}`;
let n = 0;
let db: BearbellDb;
const store = () => {
  const commit = (ops: Parameters<typeof commitWrites>[1]) =>
    commitWrites({ db, userId: USER }, ops);
  return {
    userId: USER,
    db,
    save: (table: never, rows: never) => commit([saveOp(table, rows)]),
  } as never;
};

const recapReply = {
  ok: true,
  budget: 'ok',
  data: {
    headline: 'A solid week',
    highlights: ['Two sessions.', 'Chest led.'],
    tip: 'Add a back day.',
  },
};

async function seedWeek() {
  await commitWrites({ db, userId: USER }, [
    saveOp('exercises', [
      {
        id: id(1),
        name: 'Bench Press',
        equipment: 'barbell',
        primaryMuscle: 'chest',
        secondaryMuscles: [],
        isCustom: false,
        isFavourite: false,
        note: null,
        archivedAt: null,
      },
    ]),
    saveOp('sessions', [
      {
        id: id(10),
        routineId: null,
        trainingDate: '2026-11-30',
        startedAt: '2026-11-30T05:00:00.000Z',
        endedAt: '2026-11-30T06:00:00.000Z',
        status: 'finished',
        note: null,
      },
    ]),
    saveOp('sessionExercises', [
      {
        id: id(20),
        sessionId: id(10),
        exerciseId: id(1),
        slotId: null,
        swappedFromExerciseId: null,
        isAddon: false,
        position: 0,
      },
    ]),
    saveOp('sets', [
      {
        id: id(30),
        sessionExerciseId: id(20),
        position: 0,
        kind: 'working',
        weightKg: 60,
        reps: 8,
        completedAt: '2026-11-30T05:20:00.000Z',
        source: 'manual',
      },
    ]),
  ]);
}

beforeEach(() => {
  askAi.mockReset();
  db = new BearbellDb(`recap-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('writeRecap', () => {
  it('asks once, saves the recap and never asks again for that week', async () => {
    await seedWeek();
    askAi.mockResolvedValue(recapReply);
    expect(await writeRecap(store(), WEEK, '2026-12-05' as never)).toEqual({ status: 'saved' });

    const [feature, facts] = askAi.mock.calls[0] ?? [];
    expect(feature).toBe('recap');
    expect(facts).toMatchObject({ weekStart: '2026-11-30', trainedDays: 1, volumeKg: 480 });

    const rows = (await db.weeklyRecaps.toArray()).filter((r) => r.deletedAt === null);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ weekStart: '2026-11-30', headline: 'A solid week' });

    expect(await writeRecap(store(), WEEK, '2026-12-05' as never)).toEqual({ status: 'exists' });
    expect(askAi).toHaveBeenCalledTimes(1);
  });

  it('does not ask for a week with no workouts', async () => {
    expect(await writeRecap(store(), WEEK, '2026-12-05' as never)).toEqual({ status: 'empty' });
    expect(askAi).not.toHaveBeenCalled();
  });

  it('keeps nothing when the AI fails, so a retry can ask again', async () => {
    await seedWeek();
    askAi.mockResolvedValueOnce({ ok: false, code: 'failed' });
    expect(await writeRecap(store(), WEEK, '2026-12-05' as never)).toMatchObject({
      status: 'error',
    });
    expect(await db.weeklyRecaps.count()).toBe(0);

    askAi.mockResolvedValueOnce(recapReply);
    expect(await writeRecap(store(), WEEK, '2026-12-05' as never)).toEqual({ status: 'saved' });
  });
});
