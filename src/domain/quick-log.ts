import type { QuickLogAction } from '@shared/ai/features/quick-log.ts';
import type { FoodRating, SetKind } from '@shared/vocab.ts';
import { cleanTagList } from './food';
import { cleanSetup, effectiveSetup } from './setups';
import {
  addExercises,
  addSet,
  logSetDone,
  type SetSource,
  type SetupItem,
  setSetupToday,
  swapExercise,
  type WorkoutDraft,
} from './workout';

/*
 * Quick log: the model only returns names and numbers. This module turns them into things the
 * workout can really do (matching names to exercises that exist, never creating one) and
 * applies the ones the person confirmed. All pure; the phone shows the lines and waits for a tap.
 */

export type Candidate = { id: string; name: string };

/** What the resolver may look at: today's workout, the exercise library, slot pools, food tags. */
export type QuickLogContext = {
  /** The workout's blocks: `id` is the block, `exerciseId` the exercise in it. */
  workout: readonly {
    id: string;
    exerciseId: string;
    name: string;
    slotId: string | null;
    swappable: boolean;
  }[];
  library: readonly Candidate[];
  /** Exercises the slot's pool offers (the caller leaves out ones already in the workout). */
  poolFor(slotId: string): readonly Candidate[];
  slipTags: readonly string[];
  winTags: readonly string[];
};

// ── Matching names ───────────────────────────────────────────────────────────────────────

const stem = (word: string): string => {
  if (word.length > 4 && /(ses|xes|ches|shes)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
};

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(stem);

export type Match =
  | { kind: 'found'; candidate: Candidate }
  | { kind: 'ambiguous'; choices: Candidate[] }
  | { kind: 'none' };

const CLEAR_LEAD = 0.15;
const MIN_OVERLAP = 0.6;

/** Finds the one exercise a spoken name means, or says which ones it could be. */
export function matchName(spoken: string, candidates: readonly Candidate[]): Match {
  const said = words(spoken);
  if (said.length === 0) return { kind: 'none' };
  const key = said.join(' ');

  const scored = candidates
    .map((candidate) => {
      const have = words(candidate.name);
      if (have.join(' ') === key) return { candidate, score: 2 };
      const common = said.filter((w) => have.includes(w)).length;
      const union = new Set([...said, ...have]).size;
      const overlap = common / union;
      const contained = common === said.length || common === have.length;
      return { candidate, score: contained || overlap >= MIN_OVERLAP ? overlap : 0 };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const [top, second] = scored;
  if (!top) return { kind: 'none' };
  if (top.score === 2 || !second || top.score - second.score >= CLEAR_LEAD)
    return { kind: 'found', candidate: top.candidate };
  return { kind: 'ambiguous', choices: scored.slice(0, 3).map((s) => s.candidate) };
}

// ── Resolving what the model said ────────────────────────────────────────────────────────

export type QuickLine =
  | {
      kind: 'set';
      exerciseId: string;
      name: string;
      weightKg: number;
      reps: number;
      count: number;
      setKind: SetKind;
      /** The exercise isn't in the workout yet: confirming adds it as an add-on. */
      addToWorkout: boolean;
    }
  | { kind: 'setup'; exerciseId: string; name: string; label: string; value: string }
  | {
      kind: 'swap';
      blockId: string;
      fromName: string;
      toExerciseId: string;
      toName: string;
    }
  | { kind: 'addon'; exerciseId: string; name: string }
  | {
      kind: 'food';
      day: 'today' | 'yesterday';
      rating: FoodRating;
      tags: string[];
      note: string | null;
    }
  | {
      kind: 'unclear';
      action: QuickLogAction;
      /** Which name in the action needs choosing. */
      field: 'exercise' | 'to';
      reason: string;
      choices: Candidate[];
    };

export type UnclearLine = Extract<QuickLine, { kind: 'unclear' }>;

export function resolveActions(
  actions: readonly QuickLogAction[],
  ctx: QuickLogContext,
): QuickLine[] {
  return actions.map((a) => resolveAction(a, ctx));
}

export function resolveAction(action: QuickLogAction, ctx: QuickLogContext): QuickLine {
  const unclear = (
    field: 'exercise' | 'to',
    reason: string,
    choices: readonly Candidate[] = [],
  ): UnclearLine => ({ kind: 'unclear', action, field, reason, choices: [...choices] });

  switch (action.type) {
    case 'set': {
      const inWorkout = matchName(
        action.exercise,
        ctx.workout.map((w) => ({ id: w.exerciseId, name: w.name })),
      );
      const base = {
        kind: 'set' as const,
        weightKg: action.weightKg,
        reps: action.reps,
        count: action.count,
        setKind: action.kind,
      };
      if (inWorkout.kind === 'found')
        return {
          ...base,
          exerciseId: inWorkout.candidate.id,
          name: inWorkout.candidate.name,
          addToWorkout: false,
        };
      if (inWorkout.kind === 'ambiguous')
        return unclear('exercise', `Which one is “${action.exercise}”?`, inWorkout.choices);
      const anywhere = matchName(action.exercise, ctx.library);
      if (anywhere.kind === 'found')
        return {
          ...base,
          exerciseId: anywhere.candidate.id,
          name: anywhere.candidate.name,
          addToWorkout: true,
        };
      if (anywhere.kind === 'ambiguous')
        return unclear('exercise', `Which one is “${action.exercise}”?`, anywhere.choices);
      return unclear('exercise', `No exercise called “${action.exercise}”.`);
    }

    case 'setup': {
      const found = matchName(
        action.exercise,
        ctx.workout.map((w) => ({ id: w.exerciseId, name: w.name })),
      );
      if (found.kind === 'found')
        return {
          kind: 'setup',
          exerciseId: found.candidate.id,
          name: found.candidate.name,
          label: action.label,
          value: action.value,
        };
      if (found.kind === 'ambiguous')
        return unclear('exercise', `Which one is “${action.exercise}”?`, found.choices);
      return unclear('exercise', `“${action.exercise}” isn't in this workout.`);
    }

    case 'swap': {
      const from = matchName(
        action.exercise,
        ctx.workout.map((w) => ({ id: w.id, name: w.name })),
      );
      if (from.kind === 'ambiguous')
        return unclear('exercise', `Which one is “${action.exercise}”?`, from.choices);
      if (from.kind === 'none')
        return unclear('exercise', `“${action.exercise}” isn't in this workout.`);
      const block = ctx.workout.find((w) => w.id === from.candidate.id);
      if (!block?.swappable || !block.slotId)
        return unclear(
          'exercise',
          `${from.candidate.name} can't be swapped (ticked sets, or not a slot exercise).`,
        );
      const pool = ctx.poolFor(block.slotId);
      const to = matchName(action.to, pool);
      if (to.kind === 'found')
        return {
          kind: 'swap',
          blockId: block.id,
          fromName: block.name,
          toExerciseId: to.candidate.id,
          toName: to.candidate.name,
        };
      if (to.kind === 'ambiguous') return unclear('to', `Which one is “${action.to}”?`, to.choices);
      return unclear('to', `“${action.to}” isn't in this slot's pool.`, pool.slice(0, 4));
    }

    case 'addon': {
      const found = matchName(action.exercise, ctx.library);
      if (found.kind === 'ambiguous')
        return unclear('exercise', `Which one is “${action.exercise}”?`, found.choices);
      if (found.kind === 'none')
        return unclear('exercise', `No exercise called “${action.exercise}”.`);
      if (ctx.workout.some((w) => w.exerciseId === found.candidate.id))
        return unclear('exercise', `${found.candidate.name} is already in this workout.`);
      return { kind: 'addon', exerciseId: found.candidate.id, name: found.candidate.name };
    }

    case 'food': {
      const known = [...ctx.slipTags, ...ctx.winTags];
      const tags = cleanTagList(
        action.tags
          .map((t) => known.find((k) => k.toLowerCase() === t.trim().toLowerCase()))
          .filter((t): t is string => !!t),
      );
      return {
        kind: 'food',
        day: action.day,
        rating: action.rating,
        tags,
        note: action.note?.trim() || null,
      };
    }
  }
}

/** The person picked one of the offered names: try the line again with it. */
export function chooseFor(line: UnclearLine, choice: Candidate, ctx: QuickLogContext): QuickLine {
  const action = { ...line.action };
  if (line.field === 'to' && action.type === 'swap') action.to = choice.name;
  else if ('exercise' in action) action.exercise = choice.name;
  return resolveAction(action, ctx);
}

/** One line of plain words for the confirm list. */
export function describeLine(line: QuickLine): string {
  const kg = (n: number) => String(Math.round(n * 100) / 100);
  switch (line.kind) {
    case 'set': {
      const sets = line.count > 1 ? `${line.count} × ` : '';
      const warm = line.setKind === 'warmup' ? 'warm-up ' : '';
      const add = line.addToWorkout ? ' (adds it to the workout)' : '';
      return `${line.name}: ${warm}${sets}${kg(line.weightKg)} kg × ${line.reps}${add}`;
    }
    case 'setup':
      return `${line.name} today: ${line.label} ${line.value}`;
    case 'swap':
      return `Swap ${line.fromName} for ${line.toName}`;
    case 'addon':
      return `Add ${line.name}`;
    case 'food': {
      const when = line.day === 'yesterday' ? 'Yesterday’s food' : 'Today’s food';
      const tags = line.tags.length ? ` · ${line.tags.join(', ')}` : '';
      return `${when}: ${line.rating}${tags}`;
    }
    case 'unclear':
      return line.reason;
  }
}

// ── Applying confirmed lines ─────────────────────────────────────────────────────────────

export type ApplyInput = {
  source: SetSource;
  now: Date;
  newId: () => string;
  /** How each exercise's sets went last time, for new blocks (missing: three working sets). */
  shapes: ReadonlyMap<string, readonly SetKind[] | undefined>;
  /** Saved machine setups by exercise, which today's changes build on. */
  setups: ReadonlyMap<string, readonly SetupItem[]>;
};

/** Applies workout lines in a safe order: swaps, new exercises, sets, then machine settings. */
export function applyToWorkout(
  start: WorkoutDraft,
  lines: readonly QuickLine[],
  input: ApplyInput,
): WorkoutDraft {
  let draft = start;

  for (const line of lines) {
    if (line.kind === 'swap')
      draft = swapExercise(
        draft,
        line.blockId,
        line.toExerciseId,
        input.shapes.get(line.toExerciseId) ?? undefined,
        input.newId,
      );
  }

  const toAdd = new Map<string, null>();
  for (const line of lines) {
    if (line.kind === 'addon' || (line.kind === 'set' && line.addToWorkout))
      toAdd.set(line.exerciseId, null);
  }
  const missing = [...toAdd.keys()].filter(
    (id) => !draft.exercises.some((e) => e.exerciseId === id),
  );
  if (missing.length)
    draft = addExercises(
      draft,
      missing.map((exerciseId) => ({
        exerciseId,
        slotId: null,
        isAddon: true,
        setKinds: input.shapes.get(exerciseId) ?? undefined,
      })),
      input.newId,
    );

  for (const line of lines) {
    if (line.kind !== 'set') continue;
    for (let i = 0; i < line.count; i++) draft = fillOneSet(draft, line, input);
  }

  for (const line of lines) {
    if (line.kind !== 'setup') continue;
    const block = draft.exercises.find((e) => e.exerciseId === line.exerciseId);
    if (!block) continue;
    const items = effectiveSetup(block.setupToday, input.setups.get(line.exerciseId));
    const at = items.findIndex((i) => i.label.toLowerCase() === line.label.toLowerCase());
    const next =
      at >= 0
        ? items.map((i, n) => (n === at ? { ...i, value: line.value } : i))
        : [...items, { label: line.label, value: line.value }];
    draft = setSetupToday(draft, block.id, cleanSetup(next));
  }
  return draft;
}

type SetLine = Extract<QuickLine, { kind: 'set' }>;

/** Uses the first untouched set of the right kind, else the first unticked one, else adds one. */
function fillOneSet(draft: WorkoutDraft, line: SetLine, input: ApplyInput): WorkoutDraft {
  const block = draft.exercises.find((e) => e.exerciseId === line.exerciseId);
  if (!block) return draft;
  const open = block.sets.filter((s) => s.kind === line.setKind && !s.doneAt);
  let target = open.find((s) => s.weightKg === null && s.reps === null) ?? open[0];
  let next = draft;
  if (!target) {
    const known = new Set(block.sets.map((s) => s.id));
    next = addSet(draft, block.id, line.setKind, input.newId);
    target = next.exercises.find((e) => e.id === block.id)?.sets.find((s) => !known.has(s.id));
  }
  if (!target) return draft;
  return logSetDone(
    next,
    block.id,
    target.id,
    { weightKg: line.weightKg, reps: line.reps },
    input.source,
    input.now,
  );
}

// ── Food ─────────────────────────────────────────────────────────────────────────────────

const SEVERITY: Record<FoodRating, number> = { clean: 0, treat: 0, mostly: 1, junk: 2 };

/**
 * Folds a quick-log food line into the day's check-in. The rating only gets worse, never
 * better (a clean answer can't cancel a junk meal logged earlier); tags are added; the note
 * is appended.
 */
export function mergeFood(
  existing: { rating: FoodRating; tags: readonly string[]; note: string | null } | null,
  line: Extract<QuickLine, { kind: 'food' }>,
): { rating: FoodRating; tags: string[]; note: string | null } {
  if (!existing) return { rating: line.rating, tags: [...line.tags], note: line.note };
  const rating = SEVERITY[line.rating] > SEVERITY[existing.rating] ? line.rating : existing.rating;
  const note = [existing.note, line.note].filter(Boolean).join(' · ').slice(0, 500) || null;
  return { rating, tags: cleanTagList([...existing.tags, ...line.tags]), note };
}
