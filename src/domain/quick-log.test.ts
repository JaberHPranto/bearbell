import type { QuickLogAction } from '@shared/ai/features/quick-log.ts';
import { describe, expect, it } from 'vitest';
import {
  applyToWorkout,
  chooseFor,
  describeLine,
  matchName,
  mergeFood,
  type QuickLine,
  type QuickLogContext,
  resolveAction,
  resolveActions,
  type UnclearLine,
} from './quick-log';
import { newDraft, type WorkoutDraft } from './workout';

let n = 0;
const newId = () => `id${++n}`;
const NOW = new Date('2026-12-01T10:00:00Z');

const LIBRARY = [
  { id: 'bench', name: 'Bench Press' },
  { id: 'incbench', name: 'Incline Bench Press' },
  { id: 'smithinc', name: 'Smith Machine Incline Press' },
  { id: 'dbinc', name: 'Incline Dumbbell Press' },
  { id: 'pec', name: 'Pec Deck' },
  { id: 'shrug', name: 'Dumbbell Shrugs' },
  { id: 'curl', name: 'Barbell Curl' },
  { id: 'hammer', name: 'Hammer Curl' },
];

function workout(): WorkoutDraft {
  return newDraft(
    {
      sessionId: 's1',
      routineId: null,
      title: 'Push',
      startedAt: '2026-12-01T09:00:00Z',
      restSeconds: 120,
      exercises: [
        { exerciseId: 'bench', slotId: 'slotA', isAddon: false },
        { exerciseId: 'dbinc', slotId: 'slotB', isAddon: false },
      ],
    },
    newId,
  );
}

function context(draft = workout()): QuickLogContext {
  const name = (id: string) => LIBRARY.find((l) => l.id === id)?.name ?? id;
  return {
    workout: draft.exercises.map((e) => ({
      id: e.id,
      exerciseId: e.exerciseId,
      name: name(e.exerciseId),
      slotId: e.slotId,
      swappable: !e.sets.some((s) => s.doneAt) && !e.isAddon && e.slotId !== null,
    })),
    library: LIBRARY,
    poolFor: (slot) =>
      slot === 'slotB'
        ? [
            { id: 'smithinc', name: 'Smith Machine Incline Press' },
            { id: 'pec', name: 'Pec Deck' },
          ]
        : [],
    slipTags: ['Fried', 'Soft drink'],
    winTags: ['Home food'],
  };
}

const apply = (draft: WorkoutDraft, lines: QuickLine[], extra = {}) =>
  applyToWorkout(draft, lines, {
    source: 'voice',
    now: NOW,
    newId,
    shapes: new Map(),
    setups: new Map(),
    ...extra,
  });

describe('matchName', () => {
  it('finds an exact name ignoring case, punctuation and plurals', () => {
    expect(matchName('bench press', LIBRARY)).toMatchObject({
      kind: 'found',
      candidate: { id: 'bench' },
    });
    expect(matchName('Dumbbell shrug', LIBRARY)).toMatchObject({
      kind: 'found',
      candidate: { id: 'shrug' },
    });
  });
  it('accepts a part of a name when one exercise is clearly the closest', () => {
    expect(matchName('bench', LIBRARY)).toMatchObject({
      kind: 'found',
      candidate: { id: 'bench' },
    });
    expect(matchName('pec', LIBRARY)).toMatchObject({ kind: 'found', candidate: { id: 'pec' } });
  });
  it('lists the candidates when several fit about equally', () => {
    const r = matchName('curl', LIBRARY);
    expect(r.kind).toBe('ambiguous');
    expect(r.kind === 'ambiguous' && r.choices.map((c) => c.id).sort()).toEqual(['curl', 'hammer']);
  });
  it('finds nothing for an unknown or empty name', () => {
    expect(matchName('zercher squat', LIBRARY).kind).toBe('none');
    expect(matchName('  ', LIBRARY).kind).toBe('none');
  });
});

describe('resolveAction', () => {
  const set = (exercise: string, extra = {}): QuickLogAction => ({
    type: 'set',
    exercise,
    weightKg: 60,
    reps: 8,
    count: 1,
    kind: 'working',
    ...extra,
  });

  it('logs against an exercise already in the workout', () => {
    expect(resolveAction(set('bench'), context())).toMatchObject({
      kind: 'set',
      exerciseId: 'bench',
      addToWorkout: false,
    });
  });
  it('offers to add an exercise from the library that is not in the workout yet', () => {
    expect(resolveAction(set('pec deck'), context())).toMatchObject({
      kind: 'set',
      exerciseId: 'pec',
      addToWorkout: true,
    });
  });
  it('never invents an exercise', () => {
    const line = resolveAction(set('zercher squat'), context());
    expect(line).toMatchObject({ kind: 'unclear', choices: [] });
  });
  it('asks which one when the name could be several', () => {
    const line = resolveAction({ type: 'addon', exercise: 'curl' }, context());
    expect(line).toMatchObject({ kind: 'unclear' });
    expect((line as UnclearLine).choices.length).toBe(2);
  });
  it('swaps within the slot pool only', () => {
    const ok = resolveAction(
      { type: 'swap', exercise: 'incline dumbbell press', to: 'smith incline' },
      context(),
    );
    expect(ok).toMatchObject({ kind: 'swap', toExerciseId: 'smithinc' });
    const outside = resolveAction(
      { type: 'swap', exercise: 'incline dumbbell press', to: 'hammer curl' },
      context(),
    );
    expect(outside).toMatchObject({ kind: 'unclear', field: 'to' });
  });
  it("won't swap a block that already has a ticked set", () => {
    let d = workout();
    d = apply(d, [resolveAction(set('incline dumbbell press'), context(d))]);
    const line = resolveAction(
      { type: 'swap', exercise: 'incline dumbbell press', to: 'pec deck' },
      context(d),
    );
    expect(line.kind).toBe('unclear');
  });
  it('refuses a setup for an exercise that is not in the workout', () => {
    expect(
      resolveAction({ type: 'setup', exercise: 'pec deck', label: 'Seat', value: '7' }, context())
        .kind,
    ).toBe('unclear');
  });
  it('says so when an add-on is already in the workout', () => {
    expect(resolveAction({ type: 'addon', exercise: 'bench press' }, context()).kind).toBe(
      'unclear',
    );
  });
  it('keeps only food tags from the person’s own lists, with their spelling', () => {
    const line = resolveAction(
      {
        type: 'food',
        day: 'today',
        rating: 'mostly',
        tags: ['soft drink', 'Mystery tag', 'HOME FOOD'],
        note: ' biryani ',
      },
      context(),
    );
    expect(line).toMatchObject({
      kind: 'food',
      tags: ['Soft drink', 'Home food'],
      note: 'biryani',
    });
  });
  it('lets a choice fix an unclear line', () => {
    const ctx = context();
    const line = resolveAction({ type: 'addon', exercise: 'curl' }, ctx) as UnclearLine;
    const choice = line.choices.find((c) => c.id === 'hammer');
    if (!choice) throw new Error('no choice');
    expect(chooseFor(line, choice, ctx)).toEqual({
      kind: 'addon',
      exerciseId: 'hammer',
      name: 'Hammer Curl',
    });
  });
  it('lets a choice fix the swap target', () => {
    const ctx = context();
    const line = resolveAction(
      { type: 'swap', exercise: 'incline dumbbell press', to: 'hammer curl' },
      ctx,
    ) as UnclearLine;
    const pick = line.choices.find((c) => c.id === 'pec');
    if (!pick) throw new Error('no choice');
    expect(chooseFor(line, pick, ctx)).toMatchObject({ kind: 'swap', toExerciseId: 'pec' });
  });
});

describe('applyToWorkout', () => {
  it('ticks the first untouched sets and records how they were logged', () => {
    const draft = workout();
    const lines = resolveActions(
      [{ type: 'set', exercise: 'bench', weightKg: 60, reps: 8, count: 2, kind: 'working' }],
      context(draft),
    );
    const out = apply(draft, lines);
    const sets = out.exercises[0]?.sets ?? [];
    expect(sets.slice(0, 2)).toMatchObject([
      { weightKg: 60, reps: 8, doneAt: NOW.toISOString(), source: 'voice' },
      { weightKg: 60, reps: 8, doneAt: NOW.toISOString(), source: 'voice' },
    ]);
    expect(sets[2]?.doneAt).toBeNull();
    expect(sets).toHaveLength(3);
  });
  it('adds a set when all of them are used', () => {
    let d = workout();
    const log = (w: number) =>
      resolveActions(
        [{ type: 'set', exercise: 'bench', weightKg: w, reps: 5, count: 4, kind: 'working' }],
        context(d),
      );
    d = apply(d, log(50));
    expect(d.exercises[0]?.sets.filter((s) => s.doneAt)).toHaveLength(4);
    expect(d.exercises[0]?.sets).toHaveLength(4);
  });
  it('puts a warm-up before the working sets', () => {
    const draft = workout();
    const lines = resolveActions(
      [{ type: 'set', exercise: 'bench', weightKg: 20, reps: 10, count: 1, kind: 'warmup' }],
      context(draft),
    );
    const sets = apply(draft, lines).exercises[0]?.sets ?? [];
    expect(sets[0]).toMatchObject({ kind: 'warmup', weightKg: 20, doneAt: NOW.toISOString() });
    expect(sets).toHaveLength(4);
  });
  it('adds a missing exercise as an add-on, then logs into it', () => {
    const draft = workout();
    const lines = resolveActions(
      [{ type: 'set', exercise: 'pec deck', weightKg: 40, reps: 12, count: 1, kind: 'working' }],
      context(draft),
    );
    const out = apply(draft, lines);
    const added = out.exercises.at(-1);
    expect(added).toMatchObject({ exerciseId: 'pec', isAddon: true });
    expect(added?.sets[0]).toMatchObject({ weightKg: 40, reps: 12, source: 'voice' });
  });
  it('swaps first, so sets can go to the new exercise', () => {
    const draft = workout();
    const ctx = context(draft);
    const lines = resolveActions(
      [
        { type: 'swap', exercise: 'incline dumbbell press', to: 'smith incline' },
        {
          type: 'set',
          exercise: 'smith machine incline press',
          weightKg: 50,
          reps: 10,
          count: 1,
          kind: 'working',
        },
      ],
      ctx,
    );
    const out = apply(draft, lines);
    expect(out.exercises.map((e) => e.exerciseId)).toEqual(['bench', 'smithinc']);
    expect(out.exercises[1]?.swappedFromExerciseId).toBe('dbinc');
    expect(out.exercises[1]?.sets[0]).toMatchObject({ weightKg: 50, reps: 10 });
  });
  it('adds an exercise only once even if two lines name it', () => {
    const draft = workout();
    const lines = resolveActions(
      [
        { type: 'addon', exercise: 'dumbbell shrugs' },
        {
          type: 'set',
          exercise: 'dumbbell shrugs',
          weightKg: 30,
          reps: 12,
          count: 1,
          kind: 'working',
        },
      ],
      context(draft),
    );
    const out = apply(draft, lines);
    expect(out.exercises.filter((e) => e.exerciseId === 'shrug')).toHaveLength(1);
  });
  it('changes one machine setting for today and keeps the rest of the saved setup', () => {
    const draft = workout();
    const lines = resolveActions(
      [{ type: 'setup', exercise: 'bench', label: 'seat', value: '7' }],
      context(draft),
    );
    const saved = new Map([
      [
        'bench',
        [
          { label: 'Seat', value: '4' },
          { label: 'Back', value: '2' },
        ],
      ],
    ]);
    const out = apply(draft, lines, { setups: saved });
    expect(out.exercises[0]?.setupToday).toEqual([
      { label: 'Seat', value: '7' },
      { label: 'Back', value: '2' },
    ]);
  });
  it('ignores unclear and food lines', () => {
    const draft = workout();
    const lines = resolveActions(
      [
        { type: 'addon', exercise: 'zzz' },
        { type: 'food', day: 'today', rating: 'junk', tags: [] },
      ],
      context(draft),
    );
    expect(apply(draft, lines)).toEqual(draft);
  });
});

describe('describeLine', () => {
  it('reads like a sentence', () => {
    const [line] = resolveActions(
      [{ type: 'set', exercise: 'bench', weightKg: 62.5, reps: 8, count: 3, kind: 'working' }],
      context(),
    );
    expect(line && describeLine(line)).toBe('Bench Press: 3 × 62.5 kg × 8');
  });
});

describe('mergeFood', () => {
  const food = (
    rating: 'clean' | 'mostly' | 'junk' | 'treat',
    tags: string[] = [],
    note: string | null = null,
  ) => ({ kind: 'food', day: 'today', rating, tags, note }) as const;
  it('creates the day when there is none', () => {
    expect(mergeFood(null, food('junk', ['Fried'], 'biryani'))).toEqual({
      rating: 'junk',
      tags: ['Fried'],
      note: 'biryani',
    });
  });
  it('only ever makes the day’s rating worse', () => {
    expect(mergeFood({ rating: 'junk', tags: [], note: null }, food('clean')).rating).toBe('junk');
    expect(mergeFood({ rating: 'clean', tags: [], note: null }, food('junk')).rating).toBe('junk');
    expect(mergeFood({ rating: 'clean', tags: [], note: null }, food('treat')).rating).toBe(
      'clean',
    );
    expect(mergeFood({ rating: 'treat', tags: [], note: null }, food('mostly')).rating).toBe(
      'mostly',
    );
  });
  it('adds tags and notes to what is there', () => {
    expect(
      mergeFood(
        { rating: 'mostly', tags: ['Fried'], note: 'lunch' },
        food('mostly', ['fried', 'Soft drink'], 'coke'),
      ),
    ).toEqual({
      rating: 'mostly',
      tags: ['Fried', 'Soft drink'],
      note: 'lunch · coke',
    });
  });
});
