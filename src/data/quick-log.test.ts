import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyToWorkout, resolveActions } from '../domain/quick-log';
import { finishedRows, newDraft } from '../domain/workout';
import { BearbellDb } from './db';
import { loadDraft, saveDraft } from './workouts';

let n = 0;
let db: BearbellDb;
const newId = () => `id${++n}`;

beforeEach(() => {
  db = new BearbellDb(`quick-log-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

describe('how a set was logged survives the draft and the finished workout', () => {
  it('keeps "voice" through save, reload and finish', async () => {
    const start = newDraft(
      {
        sessionId: 's1',
        routineId: null,
        title: 'Push',
        startedAt: '2026-12-01T09:00:00.000Z',
        restSeconds: 120,
        exercises: [{ exerciseId: 'bench', slotId: null, isAddon: false }],
      },
      newId,
    );
    const lines = resolveActions(
      [{ type: 'set', exercise: 'bench press', weightKg: 60, reps: 8, count: 1, kind: 'working' }],
      {
        workout: [
          {
            id: start.exercises[0]?.id ?? '',
            exerciseId: 'bench',
            name: 'Bench Press',
            slotId: null,
            swappable: false,
          },
        ],
        library: [{ id: 'bench', name: 'Bench Press' }],
        poolFor: () => [],
        slipTags: [],
        winTags: [],
      },
    );
    const logged = applyToWorkout(start, lines, {
      source: 'voice',
      now: new Date('2026-12-01T09:30:00.000Z'),
      newId,
      shapes: new Map(),
      setups: new Map(),
    });

    await saveDraft(db, logged);
    const reloaded = await loadDraft(db);
    expect(reloaded?.exercises[0]?.sets[0]?.source).toBe('voice');

    const rows =
      reloaded && finishedRows(reloaded, new Date('2026-12-01T10:00:00.000Z'), '2026-12-01');
    expect(rows?.sets.map((s) => s.source)).toEqual(['voice']);
  });

  it('a set ticked by hand stays "manual", even in a draft saved before quick log', async () => {
    const start = newDraft(
      {
        sessionId: 's2',
        routineId: null,
        title: 'Pull',
        startedAt: '2026-12-01T09:00:00.000Z',
        restSeconds: 120,
        exercises: [{ exerciseId: 'row', slotId: null, isAddon: false }],
      },
      newId,
    );
    const set = start.exercises[0]?.sets[0];
    if (!set) throw new Error('no set');
    const ticked = {
      ...start,
      exercises: [
        {
          ...start.exercises[0],
          sets: [{ ...set, weightKg: 40, reps: 10, doneAt: '2026-12-01T09:20:00.000Z' }],
        },
      ],
    } as typeof start;
    await saveDraft(db, ticked);
    const reloaded = await loadDraft(db);
    const rows =
      reloaded && finishedRows(reloaded, new Date('2026-12-01T10:00:00.000Z'), '2026-12-01');
    expect(rows?.sets.map((s) => s.source)).toEqual(['manual']);
  });
});
