import { type RecapOutput, recapOutput } from '@shared/ai/features/recap.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { buildRecapFacts, type RecapInput, type RecapWeek } from '@/domain/recap';
import { addDays, type IsoDate, trainingDate } from '@/domain/time';
import { goalStreak } from '@/domain/xp';
import { AI_ERROR_TEXT, askAi, useAiSettings } from './ai';
import type { BearbellDb } from './db';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import type { RowOf } from './sync/tables';
import { goalOfWeek } from './xp';

export type Recap = RowOf<'weeklyRecaps'>;

const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null);

/** Gathers one week's rows from the phone and the week before's volume, ready for `buildRecapFacts`. */
export async function loadRecapInput(
  db: BearbellDb,
  userId: string,
  weekStart: IsoDate,
  today: IsoDate,
): Promise<RecapInput> {
  const weekEnd = addDays(weekStart, 6);
  const prevStart = addDays(weekStart, -7);
  const inWeek = (d: string) => d >= weekStart && d <= weekEnd;

  const sessions = live(await db.sessions.toArray()).filter(
    (s) => s.status === 'finished' && s.trainingDate >= prevStart && s.trainingDate <= weekEnd,
  );
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const routines = new Map((await db.routines.toArray()).map((r) => [r.id, r.name]));
  const entries = live(
    await db.sessionExercises
      .where('sessionId')
      .anyOf(sessions.map((s) => s.id))
      .toArray(),
  );
  const sets = live(
    await db.sets
      .where('sessionExerciseId')
      .anyOf(entries.map((e) => e.id))
      .toArray(),
  );

  const setsOf = (sessionId: string) =>
    entries
      .filter((e) => e.sessionId === sessionId)
      .flatMap((e) => {
        const muscle = exercises.get(e.exerciseId)?.primaryMuscle;
        return muscle
          ? sets
              .filter((s) => s.sessionExerciseId === e.id)
              .map((s) => ({
                kind: s.kind,
                weightKg: s.weightKg,
                reps: s.reps,
                muscle,
                exerciseId: e.exerciseId,
              }))
          : [];
      });

  const thisWeek = sessions
    .filter((s) => inWeek(s.trainingDate))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((s) => ({
      trainingDate: s.trainingDate as IsoDate,
      title: (s.routineId && routines.get(s.routineId)) || 'Workout',
      sets: setsOf(s.id),
    }));
  const prevSessions = sessions.filter((s) => s.trainingDate < weekStart);
  const prevVolumeKg = prevSessions.length
    ? prevSessions
        .flatMap((s) => setsOf(s.id))
        .reduce((sum, s) => (s.kind === 'working' ? sum + s.weightKg * s.reps : sum), 0)
    : null;

  const records = live(await db.personalRecords.toArray())
    .filter((r) => !r.isBaseline && inWeek(trainingDate(new Date(r.achievedAt))))
    .flatMap((r) => {
      const exercise = exercises.get(r.exerciseId)?.name;
      return exercise ? [{ exercise, kind: r.kind, value: r.value, weightKg: r.weightKg }] : [];
    });

  const settings = await db.settings.get(userId);
  const goalWeeks = live(await db.xpEvents.toArray())
    .filter((e) => e.source === 'goal_week')
    .map((e) => e.refId);

  return {
    weekStart,
    goal: (await goalOfWeek(db, weekStart)) ?? 5,
    cleanGoal: settings?.cleanGoal ?? 5,
    streakWeeks: goalStreak(goalWeeks, today).current,
    sessions: thisWeek,
    prevVolumeKg,
    records,
    daily: live(await db.dailyLogs.toArray()).filter((d) => inWeek(d.date)),
    food: live(await db.foodLogs.toArray()).filter((f) => inWeek(f.date)),
    slipTags: settings?.slipTags ?? [],
  };
}

export type WriteResult =
  | { status: 'saved' }
  | { status: 'exists' }
  | { status: 'empty' }
  | { status: 'error'; message: string };

/** Writes the week's recap once: nothing is asked when one is already saved or the week had no workouts. */
export async function writeRecap(
  store: UserStore,
  weekStart: IsoDate,
  today: IsoDate,
): Promise<WriteResult> {
  const have = live(await store.db.weeklyRecaps.where('weekStart').equals(weekStart).toArray());
  if (have.length > 0) return { status: 'exists' };

  const facts = buildRecapFacts(await loadRecapInput(store.db, store.userId, weekStart, today));
  if (facts.workouts.length === 0) return { status: 'empty' };

  const result = await askAi('recap', facts, recapOutput);
  if (!result.ok) return { status: 'error', message: AI_ERROR_TEXT[result.code] };

  // Another phone may have written it while this one waited.
  const again = live(await store.db.weeklyRecaps.where('weekStart').equals(weekStart).toArray());
  if (again.length > 0) return { status: 'exists' };
  await store.save('weeklyRecaps', [{ id: newId(), weekStart, ...result.data }]);
  return { status: 'saved' };
}

export type RecapView =
  | { state: 'hidden' }
  | { state: 'writing' }
  | { state: 'failed'; message: string; retry: () => void }
  | { state: 'ready'; recap: Pick<Recap, 'weekStart'> & RecapOutput };

/**
 * The recap card's state: the saved recap if there is one; otherwise, on a day it may be
 * written and with the AI switch on, one attempt to write it (a failure shows a retry button
 * instead of trying again on its own).
 */
export function useWeeklyRecap(week: RecapWeek | null, today: IsoDate): RecapView {
  const store = useStore();
  const ai = useAiSettings();
  const saved = useLiveQuery(
    async () =>
      week
        ? (live(
            await store.db.weeklyRecaps.where('weekStart').equals(week.weekStart).toArray(),
          )[0] ?? null)
        : null,
    [store.db, week?.weekStart],
  );
  const [attempt, setAttempt] = useState<{
    week: string;
    state: 'writing' | 'failed' | 'done';
    message?: string;
  } | null>(null);
  const tried = useRef(new Set<string>());

  const enabled = ai ? ai.features.recap !== false : false;
  const weekKey = week?.weekStart ?? null;
  const canWrite = !!week?.canWrite && enabled;

  const run = useCallback(
    async (key: string) => {
      setAttempt({ week: key, state: 'writing' });
      const result = await writeRecap(store, key as IsoDate, today);
      setAttempt(
        result.status === 'error'
          ? { week: key, state: 'failed', message: result.message }
          : { week: key, state: 'done' },
      );
    },
    [store, today],
  );

  useEffect(() => {
    if (!weekKey || !canWrite || saved !== null || tried.current.has(weekKey)) return;
    tried.current.add(weekKey);
    void run(weekKey);
  }, [weekKey, canWrite, saved, run]);

  if (!weekKey || saved === undefined) return { state: 'hidden' };
  if (saved)
    return {
      state: 'ready',
      recap: {
        weekStart: saved.weekStart,
        headline: saved.headline,
        highlights: saved.highlights,
        tip: saved.tip,
      },
    };
  if (!canWrite) return { state: 'hidden' };
  if (attempt?.week !== weekKey) return { state: 'hidden' };
  if (attempt.state === 'writing') return { state: 'writing' };
  if (attempt.state === 'failed')
    return {
      state: 'failed',
      message: attempt.message ?? '',
      retry: () => void run(weekKey),
    };
  return { state: 'hidden' };
}
