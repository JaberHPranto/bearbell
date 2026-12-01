import { describe, expect, it } from 'vitest';
import {
  addSet,
  adjustRest,
  canSwap,
  clock,
  finishedRows,
  hasOpenSet,
  matchPrevious,
  moveExercise,
  newDraft,
  type PreviousSet,
  parseReps,
  parseWeight,
  removeLastOpenSet,
  restLeft,
  setKind,
  setKindsOf,
  setLabels,
  setSetupToday,
  startRest,
  stopRest,
  suggestion,
  summarise,
  swapExercise,
  toggleSetDone,
  updateSet,
  usualAfterSwap,
  type WorkoutDraft,
} from './workout';

function ids() {
  let n = 0;
  return () => `id-${++n}`;
}

const T0 = new Date('2026-11-30T12:00:00.000Z');

function draftWith(setKinds = ['working', 'working'] as const): WorkoutDraft {
  return newDraft(
    {
      sessionId: 'session',
      routineId: 'routine',
      title: 'Push A',
      startedAt: T0.toISOString(),
      restSeconds: 120,
      exercises: [
        { exerciseId: 'bench', slotId: 'slot-chest', isAddon: false, setKinds },
        { exerciseId: 'curl', slotId: null, isAddon: true },
      ],
    },
    ids(),
  );
}

const ex = (d: WorkoutDraft, i: number) => {
  const e = d.exercises[i];
  if (!e) throw new Error(`no exercise ${i}`);
  return e;
};

const prev = (kind: PreviousSet['kind'], weightKg: number, reps: number): PreviousSet => ({
  kind,
  weightKg,
  reps,
});

describe('starting', () => {
  it('uses the given set shape, or three working sets', () => {
    const d = draftWith();
    expect(ex(d, 0).sets.map((s) => s.kind)).toEqual(['working', 'working']);
    expect(ex(d, 1).sets).toHaveLength(3);
    expect(ex(d, 1).isAddon).toBe(true);
  });

  it('copies the last session’s shape with warm-ups first', () => {
    expect(setKindsOf([prev('working', 60, 8), prev('warmup', 40, 10)])).toEqual([
      'warmup',
      'working',
    ]);
    expect(setKindsOf([])).toBeUndefined();
  });
});

describe('sets', () => {
  it('keeps warm-ups above working sets', () => {
    let d = draftWith();
    const benchId = ex(d, 0).id;
    d = addSet(d, benchId, 'warmup', () => 'w1');
    expect(ex(d, 0).sets.map((s) => s.kind)).toEqual(['warmup', 'working', 'working']);
    const last = ex(d, 0).sets[2]?.id ?? '';
    d = setKind(d, benchId, last, 'warmup');
    expect(setLabels(ex(d, 0).sets)).toEqual(['W', 'W', '1']);
  });

  it('parses typed weights and reps', () => {
    expect(parseWeight('62,5')).toBe(62.5);
    expect(parseWeight('')).toBeNull();
    expect(parseWeight('501')).toBeUndefined();
    expect(parseWeight('abc')).toBeUndefined();
    expect(parseReps('8')).toBe(8);
    expect(parseReps('8.5')).toBeUndefined();
    expect(parseReps('101')).toBeUndefined();
  });
});

describe('previous and suggestions', () => {
  const sets = [
    { kind: 'warmup' as const },
    { kind: 'working' as const },
    { kind: 'working' as const },
  ];

  it('matches by kind and order within the kind', () => {
    const last = [prev('working', 60, 8), prev('warmup', 40, 10), prev('working', 62.5, 6)];
    expect(matchPrevious(sets, last)).toEqual([
      prev('warmup', 40, 10),
      prev('working', 60, 8),
      prev('working', 62.5, 6),
    ]);
    expect(matchPrevious(sets, undefined)).toEqual([undefined, undefined, undefined]);
  });

  it('falls back to the set above when there is no previous', () => {
    let d = draftWith();
    const e = ex(d, 0);
    d = updateSet(d, e.id, e.sets[0]?.id ?? '', { weightKg: 70, reps: 5 });
    expect(suggestion(ex(d, 0).sets, 1, undefined)).toEqual({ weightKg: 70, reps: 5 });
    expect(suggestion(ex(d, 0).sets, 0, undefined)).toBeNull();
  });
});

describe('ticking a set', () => {
  it('fills blanks from last session', () => {
    const d = draftWith();
    const e = ex(d, 0);
    const r = toggleSetDone(d, e.id, e.sets[0]?.id ?? '', T0, [prev('working', 60, 8)]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(ex(r.draft, 0).sets[0]).toMatchObject({
      weightKg: 60,
      reps: 8,
      doneAt: T0.toISOString(),
    });
  });

  it('keeps what was typed over the suggestion', () => {
    let d = draftWith();
    const e = ex(d, 0);
    const setId = e.sets[0]?.id ?? '';
    d = updateSet(d, e.id, setId, { reps: 10 });
    const r = toggleSetDone(d, e.id, setId, T0, [prev('working', 60, 8)]);
    expect(r.ok && ex(r.draft, 0).sets[0]).toMatchObject({ weightKg: 60, reps: 10 });
  });

  it('refuses without reps or weight, allows 0 kg', () => {
    let d = draftWith();
    const e = ex(d, 0);
    const setId = e.sets[0]?.id ?? '';
    expect(toggleSetDone(d, e.id, setId, T0, undefined)).toEqual({
      ok: false,
      reason: 'missing-reps',
    });
    d = updateSet(d, e.id, setId, { reps: 12 });
    expect(toggleSetDone(d, e.id, setId, T0, undefined)).toEqual({
      ok: false,
      reason: 'missing-weight',
    });
    d = updateSet(d, e.id, setId, { weightKg: 0 });
    expect(toggleSetDone(d, e.id, setId, T0, undefined).ok).toBe(true);
  });

  it('un-ticks a done set and keeps its numbers', () => {
    const d = draftWith();
    const e = ex(d, 0);
    const setId = e.sets[0]?.id ?? '';
    const once = toggleSetDone(d, e.id, setId, T0, [prev('working', 60, 8)]);
    if (!once.ok) throw new Error('expected ok');
    const twice = toggleSetDone(once.draft, e.id, setId, T0, undefined);
    expect(twice.ok && ex(twice.draft, 0).sets[0]).toMatchObject({ weightKg: 60, doneAt: null });
  });
});

describe('rest timer', () => {
  it('counts down from the wall clock', () => {
    const d = startRest(draftWith(), T0);
    expect(restLeft(d, T0)).toBe(120);
    expect(restLeft(d, new Date(T0.getTime() + 119_400))).toBe(1);
    expect(restLeft(d, new Date(T0.getTime() + 200_000))).toBe(0);
    expect(restLeft(stopRest(d), T0)).toBeNull();
  });

  it('adjusts by steps and stops when taken below zero', () => {
    const d = startRest(draftWith(), T0, 30);
    expect(restLeft(adjustRest(d, T0, 15), T0)).toBe(45);
    expect(adjustRest(d, T0, -30).restEndsAt).toBeNull();
  });

  it('formats clocks', () => {
    expect(clock(5)).toBe('0:05');
    expect(clock(125)).toBe('2:05');
    expect(clock(3725)).toBe('1:02:05');
  });
});

describe('finishing', () => {
  function played() {
    let d = draftWith();
    const bench = ex(d, 0);
    for (const s of bench.sets) {
      const r = toggleSetDone(d, bench.id, s.id, T0, [
        prev('working', 60, 8),
        prev('working', 60, 7),
      ]);
      if (r.ok) d = r.draft;
    }
    const curl = ex(d, 1);
    d = updateSet(d, curl.id, curl.sets[0]?.id ?? '', { weightKg: 30 }); // typed, never ticked
    return d;
  }

  it('summarises ticked sets and flags typed-but-unticked ones', () => {
    expect(summarise(played())).toEqual({ doneSets: 2, unticked: 1, exercises: 1, volumeKg: 900 });
  });

  it('keeps only ticked sets and exercises that have them', () => {
    const rows = finishedRows(played(), new Date('2026-11-30T13:00:00Z'), '2026-11-30');
    expect(rows?.session).toMatchObject({
      status: 'finished',
      trainingDate: '2026-11-30',
      note: null,
    });
    expect(rows?.exercises.map((e) => [e.exerciseId, e.position])).toEqual([['bench', 0]]);
    expect(rows?.sets.map((s) => [s.position, s.weightKg, s.reps])).toEqual([
      [0, 60, 8],
      [1, 60, 7],
    ]);
  });

  it('returns null when nothing was ticked', () => {
    expect(finishedRows(draftWith(), T0, '2026-11-30')).toBeNull();
  });

  it('never ends before it started', () => {
    const rows = finishedRows(played(), new Date('2026-11-30T11:00:00Z'), '2026-11-30');
    expect(rows?.session.endedAt).toBe(T0.toISOString());
  });

  it('reorders exercises', () => {
    const d = draftWith();
    expect(moveExercise(d, ex(d, 1).id, -1).exercises.map((e) => e.exerciseId)).toEqual([
      'curl',
      'bench',
    ]);
    expect(moveExercise(d, ex(d, 0).id, -1)).toBe(d);
  });
});

describe('swapping from the pool', () => {
  const tick = (d: WorkoutDraft, i: number) => {
    const r = toggleSetDone(d, ex(d, i).id, ex(d, i).sets[0]?.id ?? '', T0, [
      prev('working', 60, 8),
    ]);
    if (!r.ok) throw new Error('could not tick');
    return r.draft;
  };

  it("replaces the exercise in place, with the new exercise's set shape", () => {
    const d = draftWith();
    const swapped = swapExercise(d, ex(d, 0).id, 'incline', ['warmup', 'working'], ids());
    expect(ex(swapped, 0)).toMatchObject({
      id: ex(d, 0).id,
      exerciseId: 'incline',
      slotId: 'slot-chest',
      swappedFromExerciseId: 'bench',
    });
    expect(ex(swapped, 0).sets.map((s) => s.kind)).toEqual(['warmup', 'working']);
    expect(ex(swapped, 1).exerciseId).toBe('curl');
  });

  it('keeps the first original through repeated swaps, and swapping back clears it', () => {
    const d = draftWith();
    const a = swapExercise(d, ex(d, 0).id, 'incline', undefined, ids());
    const b = swapExercise(a, ex(a, 0).id, 'dips', undefined, ids());
    expect(ex(b, 0).swappedFromExerciseId).toBe('bench');
    const back = swapExercise(b, ex(b, 0).id, 'bench', undefined, ids());
    expect(ex(back, 0).swappedFromExerciseId).toBeNull();
  });

  it('is refused once a set is ticked, for add-ons, and for exercises already in the workout', () => {
    const d = draftWith();
    expect(canSwap(ex(d, 0))).toBe(true);
    expect(canSwap(ex(d, 1))).toBe(false);
    expect(swapExercise(d, ex(d, 1).id, 'x', undefined, ids())).toBe(d);
    expect(swapExercise(d, ex(d, 0).id, 'curl', undefined, ids())).toBe(d);
    const started = tick(d, 0);
    expect(canSwap(ex(started, 0))).toBe(false);
    expect(swapExercise(started, ex(started, 0).id, 'incline', undefined, ids())).toBe(started);
  });

  it('lets a focus exercise (no slot, not an add-on) swap too', () => {
    const d = newDraft(
      {
        sessionId: 's',
        routineId: null,
        title: 'Chest focus',
        startedAt: T0.toISOString(),
        restSeconds: 120,
        exercises: [{ exerciseId: 'bench', slotId: null, isAddon: false }],
      },
      ids(),
    );
    expect(canSwap(ex(d, 0))).toBe(true);
    expect(ex(swapExercise(d, ex(d, 0).id, 'incline', undefined, ids()), 0).exerciseId).toBe(
      'incline',
    );
  });

  it('is written to the finished rows', () => {
    const d = draftWith();
    const swapped = tick(swapExercise(d, ex(d, 0).id, 'incline', undefined, ids()), 0);
    const rows = finishedRows(swapped, new Date(T0.getTime() + 60_000), '2026-11-30');
    expect(rows?.exercises[0]).toMatchObject({
      exerciseId: 'incline',
      swappedFromExerciseId: 'bench',
    });
  });

  it('today-only setup lives on the exercise and is cleared by a swap', () => {
    const d = draftWith();
    const withSetup = setSetupToday(d, ex(d, 0).id, [{ label: 'Seat', value: '5' }]);
    expect(ex(withSetup, 0).setupToday).toEqual([{ label: 'Seat', value: '5' }]);
    const swapped = swapExercise(withSetup, ex(d, 0).id, 'incline', undefined, ids());
    expect(ex(swapped, 0).setupToday).toBeNull();
  });
});

describe('usual picks after a swap', () => {
  const pool = [
    { id: 'p1', exerciseId: 'bench', isUsual: true },
    { id: 'p2', exerciseId: 'incline', isUsual: false },
    { id: 'p3', exerciseId: 'dips', isUsual: true },
  ];

  it('the chosen one becomes usual and the replaced one stops being usual', () => {
    expect(usualAfterSwap(pool, 'bench', 'incline')).toEqual([
      { id: 'p2', exerciseId: 'incline', isUsual: true },
      { id: 'p1', exerciseId: 'bench', isUsual: false },
    ]);
  });

  it('changes nothing when the chosen one was already usual', () => {
    expect(usualAfterSwap(pool, 'bench', 'dips')).toEqual([]);
  });

  it('changes nothing when either is not in the pool', () => {
    expect(usualAfterSwap(pool, 'bench', 'nope')).toEqual([]);
    expect(usualAfterSwap(pool, 'nope', 'incline')).toEqual([]);
  });
});

describe('removeLastOpenSet', () => {
  it('drops the last unticked working set, never a ticked one', () => {
    const start = draftWith(['warmup', 'working', 'working'] as never);
    const first = ex(start, 0);
    const r = toggleSetDone(start, first.id, first.sets[1]?.id ?? '', T0, [prev('working', 60, 8)]);
    if (!r.ok) throw new Error('could not tick');
    const d = r.draft;
    const once = removeLastOpenSet(d, ex(d, 0).id);
    expect(ex(once, 0).sets.map((s) => [s.kind, s.doneAt !== null])).toEqual([
      ['warmup', false],
      ['working', true],
    ]);
    const twice = removeLastOpenSet(once, ex(once, 0).id);
    expect(ex(twice, 0).sets.map((s) => s.kind)).toEqual(['working']);
    expect(hasOpenSet(ex(twice, 0))).toBe(false);
    expect(removeLastOpenSet(twice, ex(twice, 0).id)).toBe(twice);
  });
});
