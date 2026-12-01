import type { SET_SOURCES, SetKind } from '@shared/vocab.ts';

export type SetSource = (typeof SET_SOURCES)[number];

/**
 * The workout in progress. It lives on the phone only (persisted on every change) and turns
 * into session rows when finished. Every function here returns a new draft; none mutate.
 */
export type DraftSet = {
  id: string;
  kind: SetKind;
  weightKg: number | null;
  reps: number | null;
  /** When the set was ticked; null while it's still to do. */
  doneAt: string | null;
  /** How the set got logged; a draft saved before quick log has none, which means manual. */
  source?: SetSource;
};

/** One machine setting, e.g. "Seat" → "4". */
export type SetupItem = { label: string; value: string };

export type DraftExercise = {
  id: string;
  exerciseId: string;
  slotId: string | null;
  isAddon: boolean;
  /** Set when this was swapped for another exercise from its slot's pool: the one it replaced. */
  swappedFromExerciseId: string | null;
  /** Machine setup for today only; null means use the saved one. */
  setupToday: SetupItem[] | null;
  sets: DraftSet[];
};

export type WorkoutDraft = {
  version: 1;
  sessionId: string;
  routineId: string | null;
  title: string;
  startedAt: string;
  exercises: DraftExercise[];
  restSeconds: number;
  restEndsAt: string | null;
  note: string;
};

/** The sets of the last finished session that had this exercise, for the "Previous" column. */
export type PreviousSet = { kind: SetKind; weightKg: number; reps: number };

type NewId = () => string;

export const WEIGHT_MAX_KG = 500;
export const REPS_MAX = 100;
export const DEFAULT_SET_KINDS: readonly SetKind[] = ['working', 'working', 'working'];

// ── Starting ─────────────────────────────────────────────────────────────────────────────

export type StartingExercise = {
  exerciseId: string;
  slotId: string | null;
  isAddon: boolean;
  /** Set shape to start with, usually the last session's; defaults to three working sets. */
  setKinds?: readonly SetKind[];
};

export function newDraft(
  input: {
    sessionId: string;
    routineId: string | null;
    title: string;
    startedAt: string;
    restSeconds: number;
    exercises: StartingExercise[];
  },
  newId: NewId,
): WorkoutDraft {
  return {
    version: 1,
    sessionId: input.sessionId,
    routineId: input.routineId,
    title: input.title,
    startedAt: input.startedAt,
    exercises: input.exercises.map((e) => newExercise(e, newId)),
    restSeconds: input.restSeconds,
    restEndsAt: null,
    note: '',
  };
}

function newExercise(e: StartingExercise, newId: NewId): DraftExercise {
  const kinds = e.setKinds?.length ? e.setKinds : DEFAULT_SET_KINDS;
  return {
    id: newId(),
    exerciseId: e.exerciseId,
    slotId: e.slotId,
    isAddon: e.isAddon,
    swappedFromExerciseId: null,
    setupToday: null,
    sets: sortSets(kinds.map((kind) => emptySet(kind, newId))),
  };
}

const emptySet = (kind: SetKind, newId: NewId): DraftSet => ({
  id: newId(),
  kind,
  weightKg: null,
  reps: null,
  doneAt: null,
});

/** The set shape of a previous session: warm-ups then working sets. */
export function setKindsOf(previous: readonly PreviousSet[] | undefined): SetKind[] | undefined {
  return previous?.length ? sortSets(previous).map((s) => s.kind) : undefined;
}

// ── Exercises ────────────────────────────────────────────────────────────────────────────

export function addExercises(
  draft: WorkoutDraft,
  items: StartingExercise[],
  newId: NewId,
): WorkoutDraft {
  return { ...draft, exercises: [...draft.exercises, ...items.map((e) => newExercise(e, newId))] };
}

export function removeExercise(draft: WorkoutDraft, id: string): WorkoutDraft {
  return { ...draft, exercises: draft.exercises.filter((e) => e.id !== id) };
}

export function moveExercise(draft: WorkoutDraft, id: string, by: -1 | 1): WorkoutDraft {
  const from = draft.exercises.findIndex((e) => e.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= draft.exercises.length) return draft;
  const exercises = [...draft.exercises];
  const [item] = exercises.splice(from, 1);
  if (!item) return draft;
  exercises.splice(to, 0, item);
  return { ...draft, exercises };
}

/** A slot exercise can be swapped for another from its pool until a set has been ticked. */
/**
 * Whether the exercise can still be swapped: a slot exercise swaps within its pool, a focus
 * exercise (no slot, not an add-on) within its muscle. Not once a set is ticked.
 */
export function canSwap(e: DraftExercise): boolean {
  return !e.isAddon && !e.sets.some((s) => s.doneAt);
}

/**
 * Replaces an exercise with another from the same slot's pool. The block keeps its place;
 * its sets start over in the shape of the new exercise's last session. Swapping back to the
 * original clears the swap. Unchanged when the exercise can't be swapped.
 */
export function swapExercise(
  draft: WorkoutDraft,
  id: string,
  toExerciseId: string,
  setKinds: readonly SetKind[] | undefined,
  newId: NewId,
): WorkoutDraft {
  const current = draft.exercises.find((e) => e.id === id);
  if (!current || !canSwap(current) || current.exerciseId === toExerciseId) return draft;
  if (draft.exercises.some((e) => e.exerciseId === toExerciseId)) return draft;
  const original = current.swappedFromExerciseId ?? current.exerciseId;
  const fresh = newExercise(
    { exerciseId: toExerciseId, slotId: current.slotId, isAddon: false, setKinds },
    newId,
  );
  return mapExercise(draft, id, () => ({
    ...fresh,
    id: current.id,
    swappedFromExerciseId: original === toExerciseId ? null : original,
  }));
}

/** Machine setup for today only. An empty list clears it back to the saved setup. */
export function setSetupToday(
  draft: WorkoutDraft,
  id: string,
  items: SetupItem[] | null,
): WorkoutDraft {
  return mapExercise(draft, id, (e) => ({ ...e, setupToday: items }));
}

type PoolRow = { id: string; exerciseId: string; isUsual: boolean };

/**
 * After a swap is kept, the exercise you picked becomes the slot's usual one and the one it
 * replaced goes back to "others", so next week starts with what you actually did. Returns the
 * pool rows to change; nothing when the new one was already usual (the usual count must not
 * shrink).
 */
export function usualAfterSwap<P extends PoolRow>(
  pool: readonly P[],
  fromExerciseId: string,
  toExerciseId: string,
): P[] {
  const to = pool.find((p) => p.exerciseId === toExerciseId);
  const from = pool.find((p) => p.exerciseId === fromExerciseId);
  if (!to || !from || to.isUsual) return [];
  return [{ ...to, isUsual: true }, ...(from.isUsual ? [{ ...from, isUsual: false }] : [])];
}

// ── Sets ─────────────────────────────────────────────────────────────────────────────────

function mapExercise(
  draft: WorkoutDraft,
  exerciseId: string,
  fn: (e: DraftExercise) => DraftExercise,
): WorkoutDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((e) => (e.id === exerciseId ? fn(e) : e)),
  };
}

/** Warm-ups first, then working sets; order inside each kind is kept. */
function sortSets<S extends { kind: SetKind }>(sets: readonly S[]): S[] {
  return [...sets.filter((s) => s.kind === 'warmup'), ...sets.filter((s) => s.kind === 'working')];
}

export function addSet(
  draft: WorkoutDraft,
  exerciseId: string,
  kind: SetKind,
  newId: NewId,
): WorkoutDraft {
  return mapExercise(draft, exerciseId, (e) => ({
    ...e,
    sets: sortSets([...e.sets, emptySet(kind, newId)]),
  }));
}

export function removeSet(draft: WorkoutDraft, exerciseId: string, setId: string): WorkoutDraft {
  return mapExercise(draft, exerciseId, (e) => ({
    ...e,
    sets: e.sets.filter((s) => s.id !== setId),
  }));
}

/** "− Set": removes the last set that isn't ticked yet (working first, else a warm-up). */
export function removeLastOpenSet(draft: WorkoutDraft, exerciseId: string): WorkoutDraft {
  const exercise = draft.exercises.find((e) => e.id === exerciseId);
  const open = exercise?.sets.filter((s) => s.doneAt === null) ?? [];
  const last = open.filter((s) => s.kind === 'working').at(-1) ?? open.at(-1);
  return last ? removeSet(draft, exerciseId, last.id) : draft;
}

/** Whether "− Set" has something to remove. */
export const hasOpenSet = (e: DraftExercise) => e.sets.some((s) => s.doneAt === null);

export function setKind(
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
  kind: SetKind,
): WorkoutDraft {
  return mapExercise(draft, exerciseId, (e) => ({
    ...e,
    sets: sortSets(e.sets.map((s) => (s.id === setId ? { ...s, kind } : s))),
  }));
}

/** Parses what was typed: blank → null, out of range or not a number → undefined (rejected). */
export function parseWeight(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > WEIGHT_MAX_KG) return undefined;
  return Math.round(n * 100) / 100;
}

export function parseReps(text: string): number | null | undefined {
  const t = text.trim();
  if (t === '') return null;
  const n = Number(t);
  if (!Number.isInteger(n) || n < 0 || n > REPS_MAX) return undefined;
  return n;
}

export function updateSet(
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
  patch: Partial<Pick<DraftSet, 'weightKg' | 'reps'>>,
): WorkoutDraft {
  return patchSet(draft, exerciseId, setId, patch);
}

/**
 * What to suggest for a set: the same set last session (by kind and order within that kind),
 * otherwise the set just above it in this workout.
 */
export function suggestion(
  sets: readonly DraftSet[],
  index: number,
  previous: readonly PreviousSet[] | undefined,
): { weightKg: number | null; reps: number | null } | null {
  const set = sets[index];
  if (!set) return null;
  const prev = matchPrevious(sets, previous)[index];
  if (prev) return { weightKg: prev.weightKg, reps: prev.reps };
  for (let i = index - 1; i >= 0; i--) {
    const above = sets[i];
    if (above?.kind === set.kind && (above.weightKg !== null || above.reps !== null)) {
      return { weightKg: above.weightKg, reps: above.reps };
    }
  }
  return null;
}

/** Previous session's set at the same position among sets of the same kind, per set. */
export function matchPrevious(
  sets: readonly { kind: SetKind }[],
  previous: readonly PreviousSet[] | undefined,
): (PreviousSet | undefined)[] {
  if (!previous?.length) return sets.map(() => undefined);
  const byKind = {
    warmup: previous.filter((p) => p.kind === 'warmup'),
    working: previous.filter((p) => p.kind === 'working'),
  };
  const seen = { warmup: 0, working: 0 };
  return sets.map((s) => byKind[s.kind][seen[s.kind]++]);
}

export type CompleteResult =
  | { ok: true; draft: WorkoutDraft }
  | { ok: false; reason: 'missing-reps' | 'missing-weight' };

/**
 * Ticks a set. Blank fields take the suggestion (so repeating last week is one tap); a set
 * needs reps above zero and a weight (0 is fine for bodyweight). Ticking a done set un-ticks it.
 */
export function toggleSetDone(
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
  now: Date,
  previous: readonly PreviousSet[] | undefined,
): CompleteResult {
  const exercise = draft.exercises.find((e) => e.id === exerciseId);
  const index = exercise?.sets.findIndex((s) => s.id === setId) ?? -1;
  const set = exercise?.sets[index];
  if (!exercise || !set) return { ok: true, draft };

  if (set.doneAt) {
    return {
      ok: true,
      draft: patchSet(draft, exerciseId, setId, { doneAt: null, source: undefined }),
    };
  }
  const hint = suggestion(exercise.sets, index, previous);
  const weightKg = set.weightKg ?? hint?.weightKg ?? null;
  const reps = set.reps ?? hint?.reps ?? null;
  if (reps === null || reps <= 0) return { ok: false, reason: 'missing-reps' };
  if (weightKg === null) return { ok: false, reason: 'missing-weight' };
  return {
    ok: true,
    draft: patchSet(draft, exerciseId, setId, { weightKg, reps, doneAt: now.toISOString() }),
  };
}

/** Fills a set in and ticks it in one step: how quick log records what was said or typed. */
export function logSetDone(
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
  values: { weightKg: number; reps: number },
  source: SetSource,
  now: Date,
): WorkoutDraft {
  return patchSet(draft, exerciseId, setId, { ...values, doneAt: now.toISOString(), source });
}

function patchSet(
  draft: WorkoutDraft,
  exerciseId: string,
  setId: string,
  patch: Partial<DraftSet>,
) {
  return mapExercise(draft, exerciseId, (e) => ({
    ...e,
    sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
  }));
}

/** "W" for warm-ups, then 1, 2, 3… for working sets. */
export function setLabels(sets: readonly { kind: SetKind }[]): string[] {
  let n = 0;
  return sets.map((s) => (s.kind === 'warmup' ? 'W' : String(++n)));
}

// ── Rest timer (wall-clock based, so it survives the screen sleeping or the app reloading) ─

export const REST_STEP_SECONDS = 15;

export function startRest(
  draft: WorkoutDraft,
  now: Date,
  seconds = draft.restSeconds,
): WorkoutDraft {
  return { ...draft, restEndsAt: new Date(now.getTime() + seconds * 1000).toISOString() };
}

export function adjustRest(draft: WorkoutDraft, now: Date, bySeconds: number): WorkoutDraft {
  if (!draft.restEndsAt) return draft;
  const ends = Date.parse(draft.restEndsAt) + bySeconds * 1000;
  return ends <= now.getTime()
    ? { ...draft, restEndsAt: null }
    : { ...draft, restEndsAt: new Date(ends).toISOString() };
}

export function stopRest(draft: WorkoutDraft): WorkoutDraft {
  return { ...draft, restEndsAt: null };
}

/** Whole seconds left (rounded up), 0 when done, null when no timer is running. */
export function restLeft(draft: Pick<WorkoutDraft, 'restEndsAt'>, now: Date): number | null {
  if (!draft.restEndsAt) return null;
  return Math.max(0, Math.ceil((Date.parse(draft.restEndsAt) - now.getTime()) / 1000));
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// ── Finishing ────────────────────────────────────────────────────────────────────────────

export type WorkoutSummary = {
  doneSets: number;
  /** Sets with numbers typed in but not ticked; finishing leaves them out. */
  unticked: number;
  exercises: number;
  /** Working sets only: weight × reps. */
  volumeKg: number;
};

export function summarise(draft: WorkoutDraft): WorkoutSummary {
  let doneSets = 0;
  let unticked = 0;
  let volumeKg = 0;
  let exercises = 0;
  for (const e of draft.exercises) {
    const done = e.sets.filter((s) => s.doneAt);
    if (done.length) exercises++;
    doneSets += done.length;
    unticked += e.sets.filter((s) => !s.doneAt && (s.weightKg !== null || s.reps !== null)).length;
    for (const s of done) {
      if (s.kind === 'working') volumeKg += (s.weightKg ?? 0) * (s.reps ?? 0);
    }
  }
  return { doneSets, unticked, exercises, volumeKg: Math.round(volumeKg * 100) / 100 };
}

export type FinishedRows = {
  session: {
    id: string;
    routineId: string | null;
    trainingDate: string;
    startedAt: string;
    endedAt: string;
    status: 'finished';
    note: string | null;
  };
  exercises: {
    id: string;
    sessionId: string;
    exerciseId: string;
    slotId: string | null;
    swappedFromExerciseId: string | null;
    isAddon: boolean;
    position: number;
  }[];
  sets: {
    id: string;
    sessionExerciseId: string;
    position: number;
    kind: SetKind;
    weightKg: number;
    reps: number;
    completedAt: string;
    source: SetSource;
  }[];
};

/**
 * The rows a finished workout becomes: only ticked sets, only exercises that have one,
 * positions renumbered. Null when nothing was ticked (there's nothing to save).
 */
export function finishedRows(
  draft: WorkoutDraft,
  endedAt: Date,
  trainingDate: string,
): FinishedRows | null {
  const kept = draft.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.doneAt) }))
    .filter((e) => e.sets.length > 0);
  if (kept.length === 0) return null;

  // The clock can't run backwards past the start (the DB checks ended_at ≥ started_at).
  const ended = new Date(Math.max(endedAt.getTime(), Date.parse(draft.startedAt))).toISOString();

  return {
    session: {
      id: draft.sessionId,
      routineId: draft.routineId,
      trainingDate,
      startedAt: draft.startedAt,
      endedAt: ended,
      status: 'finished',
      note: draft.note.trim() || null,
    },
    exercises: kept.map((e, position) => ({
      id: e.id,
      sessionId: draft.sessionId,
      exerciseId: e.exerciseId,
      slotId: e.slotId,
      swappedFromExerciseId: e.swappedFromExerciseId,
      isAddon: e.isAddon,
      position,
    })),
    sets: kept.flatMap((e) =>
      e.sets.map((s, position) => ({
        id: s.id,
        sessionExerciseId: e.id,
        position,
        kind: s.kind,
        weightKg: s.weightKg ?? 0,
        reps: s.reps ?? 0,
        completedAt: s.doneAt ?? ended,
        source: s.source ?? 'manual',
      })),
    ),
  };
}

/** 62.5 → "62.5", 60 → "60". kg only. */
export function formatKg(kg: number): string {
  return String(Math.round(kg * 100) / 100);
}
