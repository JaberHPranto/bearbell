import { DEFAULT_SLIP_TAGS, DEFAULT_WIN_TAGS } from '@db/schema';
import { type QuickLogOutput, quickLogOutput } from '@shared/ai/features/quick-log.ts';
import type { SetKind } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  type ApplyInput,
  type Candidate,
  mergeFood,
  type QuickLine,
  type QuickLogContext,
  resolveActions,
} from '@/domain/quick-log';
import { addDays, trainingDate } from '@/domain/time';
import { canSwap, type SetSource, type WorkoutDraft } from '@/domain/workout';
import { type AiResult, askAi } from './ai';
import { saveFoodLog } from './daily';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { setShapeFor } from './workouts';

type FoodLine = Extract<QuickLine, { kind: 'food' }>;

/**
 * What quick log needs to understand names: today's exercises, the whole library, each slot's
 * pool (without exercises already in the workout) and the food tag lists. Read live so the
 * confirm list always reflects what is on the phone right now.
 */
export function useQuickLogContext(draft: WorkoutDraft): QuickLogContext | undefined {
  const { db, userId } = useStore();
  const slotIds = draft.exercises.map((e) => e.slotId).filter((s): s is string => !!s);
  // Everything the lookup reads from the draft, as one string, so it reruns when (only when) that changes.
  const shape = draft.exercises
    .map((e) => `${e.id}:${e.exerciseId}:${e.slotId ?? ''}:${canSwap(e) ? 1 : 0}`)
    .join(',');

  return useLiveQuery(async () => {
    const [exercises, settings, poolRows] = await Promise.all([
      db.exercises.toArray(),
      db.settings.get(userId),
      db.slotPoolItems.where('slotId').anyOf(slotIds).toArray(),
    ]);
    const library: Candidate[] = exercises
      .filter((e) => e.deletedAt === null && e.archivedAt === null)
      .map((e) => ({ id: e.id, name: e.name }));
    const nameOf = new Map(library.map((e) => [e.id, e.name]));
    const inWorkout = new Set(draft.exercises.map((e) => e.exerciseId));
    const pools = new Map<string, Candidate[]>();
    for (const row of poolRows) {
      if (row.deletedAt !== null || inWorkout.has(row.exerciseId)) continue;
      const name = nameOf.get(row.exerciseId);
      if (name)
        pools.set(row.slotId, [...(pools.get(row.slotId) ?? []), { id: row.exerciseId, name }]);
    }
    return {
      workout: draft.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        name: nameOf.get(e.exerciseId) ?? 'Exercise',
        slotId: e.slotId,
        swappable: canSwap(e),
      })),
      library,
      poolFor: (slotId: string) => pools.get(slotId) ?? [],
      slipTags: settings?.slipTags ?? [...DEFAULT_SLIP_TAGS],
      winTags: settings?.winTags ?? [...DEFAULT_WIN_TAGS],
    };
  }, [db, userId, shape]);
}

export type QuickLogResult = AiResult<{ lines: QuickLine[]; actions: QuickLogOutput['actions'] }>;

/** Sends the text to the model and resolves its answer against what is on the phone. */
export async function parseQuickLog(text: string, ctx: QuickLogContext): Promise<QuickLogResult> {
  const result = await askAi(
    'quick_log',
    {
      text,
      exercises: ctx.workout.map((w) => w.name),
      slipTags: [...ctx.slipTags],
      winTags: [...ctx.winTags],
    },
    quickLogOutput,
  );
  if (!result.ok) return result;
  return {
    ok: true,
    budget: result.budget,
    data: { actions: result.data.actions, lines: resolveActions(result.data.actions, ctx) },
  };
}

/** What applying the confirmed lines to the workout needs from the phone's database. */
export async function prepareApply(
  store: UserStore,
  draft: WorkoutDraft,
  lines: readonly QuickLine[],
  source: SetSource,
): Promise<ApplyInput> {
  const wanted = new Set<string>();
  for (const l of lines) {
    if (l.kind === 'swap') wanted.add(l.toExerciseId);
    if (l.kind === 'addon' || (l.kind === 'set' && l.addToWorkout)) wanted.add(l.exerciseId);
  }
  const shapes = new Map<string, readonly SetKind[] | undefined>();
  for (const id of wanted) shapes.set(id, await setShapeFor(store, id, draft.sessionId));

  const rows = await store.db.exerciseSetups.toArray();
  const setups = new Map(
    rows.filter((r) => r.deletedAt === null).map((r) => [r.exerciseId, r.items]),
  );
  return { source, now: new Date(), newId, shapes, setups };
}

/** Folds a food line into that day's check-in. */
export async function applyFoodLine(store: UserStore, line: FoodLine, now = new Date()) {
  const today = trainingDate(now);
  const date = line.day === 'yesterday' ? addDays(today, -1) : today;
  const existing = (await store.db.foodLogs.where('date').equals(date).toArray()).find(
    (l) => l.deletedAt === null,
  );
  const merged = mergeFood(existing ?? null, line);
  await saveFoodLog(store, date, merged);
}
