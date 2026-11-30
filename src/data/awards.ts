import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import {
  type AwardStatus,
  awardXp,
  bestCleanWeek,
  cleanWeekRun,
  type Facts,
  hadPerfectWeek,
  hasComeback,
  newlyEarned,
  proteinMonth,
  statuses,
} from '@/domain/awards';
import { countsAsClean } from '@/domain/food';
import { totals } from '@/domain/history';
import { recordedWeek } from '@/domain/programs';
import { type IsoDate, trainingDate } from '@/domain/time';
import { goalStreak } from '@/domain/xp';
import type { BearbellDb } from './db';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { saveOp, type WriteOp } from './sync/local-writes';
import { xpOps } from './xp';

const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null);

/**
 * Lifetime totals outlive the workouts they came from (workouts leave the phone after 12
 * weeks), so each finished workout leaves a small stats row. This writes the ones missing.
 */
async function missingStatsOps(db: BearbellDb): Promise<WriteOp[]> {
  const sessions = live(await db.sessions.toArray()).filter((s) => s.status === 'finished');
  const haveStats = new Set(live(await db.sessionStats.toArray()).map((s) => s.sessionId));
  const missing = sessions.filter((s) => !haveStats.has(s.id));
  if (missing.length === 0) return [];
  const entries = live(
    await db.sessionExercises
      .where('sessionId')
      .anyOf(missing.map((s) => s.id))
      .toArray(),
  );
  const sets = live(
    await db.sets
      .where('sessionExerciseId')
      .anyOf(entries.map((e) => e.id))
      .toArray(),
  );
  const rows = missing.map((s) => {
    const mine = new Set(entries.filter((e) => e.sessionId === s.id).map((e) => e.id));
    const { sets: count, volumeKg } = totals(sets.filter((x) => mine.has(x.sessionExerciseId)));
    return {
      id: newId(),
      sessionId: s.id,
      trainingDate: s.trainingDate,
      sets: count,
      volumeKg,
      durationSec: Math.max(
        0,
        Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 1000),
      ),
    };
  });
  return [saveOp('sessionStats', rows)];
}

/** Everything the awards are judged on, read from the phone. */
export async function collectFacts(db: BearbellDb, today: IsoDate): Promise<Facts> {
  const stats = live(await db.sessionStats.toArray());
  const records = live(await db.personalRecords.toArray()).filter((r) => !r.isBaseline);
  const heaviest = live(await db.personalRecords.toArray()).filter((r) => r.kind === 'heaviest');
  const benchIds = new Set(
    (await db.exercises.toArray()).filter((e) => e.name === 'Bench Press').map((e) => e.id),
  );
  const weights = live(await db.bodyWeights.toArray()).sort((a, b) => b.date.localeCompare(a.date));
  const food = live(await db.foodLogs.toArray()).map((f) => ({
    date: f.date,
    clean: countsAsClean(f.rating),
    protein: f.protein === 'yes',
  }));
  const goalWeeks = live(await db.xpEvents.toArray()).filter((e) => e.source === 'goal_week');
  const programWeeks = await db.programWeeks.toArray();

  const dates = stats.map((s) => s.trainingDate);
  const done = new Set(live(await db.sessionExercises.toArray()).map((e) => e.exerciseId));
  const pools = new Map<string, string[]>();
  for (const p of live(await db.slotPoolItems.toArray())) {
    pools.set(p.slotId, [...(pools.get(p.slotId) ?? []), p.exerciseId]);
  }
  let pool = { done: 0, total: 0 };
  for (const ids of pools.values()) {
    const unique = [...new Set(ids)];
    const tried = unique.filter((id) => done.has(id)).length;
    if (unique.length >= 2 && tried / unique.length > (pool.total ? pool.done / pool.total : -1)) {
      pool = { done: tried, total: unique.length };
    }
  }

  return {
    workouts: stats.length,
    sets: stats.reduce((n, s) => n + s.sets, 0),
    volumeKg: stats.reduce((n, s) => n + s.volumeKg, 0),
    seconds: stats.reduce((n, s) => n + s.durationSec, 0),
    records: new Set(records.map((r) => r.setId)).size,
    cleanDays: live(await db.xpEvents.toArray()).filter((e) => e.source === 'clean_day').length,
    bestGoalStreak: goalStreak(
      goalWeeks.map((e) => e.refId),
      today,
    ).best,
    maxSessionVolumeKg: Math.max(0, ...stats.map((s) => s.volumeKg)),
    comeback: hasComeback(dates),
    perfectWeek: hadPerfectWeek(dates, (week) => recordedWeek(programWeeks, week)?.goal ?? null),
    benchKg: Math.max(0, ...heaviest.filter((r) => benchIds.has(r.exerciseId)).map((r) => r.value)),
    bodyweightKg: weights[0]?.kg ?? null,
    maxLiftKg: Math.max(0, ...heaviest.map((r) => r.value)),
    bestCleanWeek: bestCleanWeek(food),
    cleanWeekRun: cleanWeekRun(food),
    proteinMonth: proteinMonth(food),
    setups: live(await db.exerciseSetups.toArray()).length,
    voiceSets: live(await db.sets.toArray()).filter((s) => s.source === 'voice').length,
    pool,
  };
}

export type AwardResult = { earned: AwardStatus[]; xp: number };

/**
 * Writes what has just been earned: the award and its XP, in one batch. Cheap enough to call
 * after anything that can earn one (a workout, a food answer, a weigh-in, a machine setup).
 */
export async function checkAwards(store: Pick<UserStore, 'db' | 'commit'>): Promise<AwardResult> {
  const { db } = store;
  await store.commit(await missingStatsOps(db));
  const today = trainingDate(new Date());
  const all = statuses(await collectFacts(db, today));
  const onFile = new Set(live(await db.awards.toArray()).map((a) => a.code));
  const earned = newlyEarned(all, onFile);
  if (earned.length === 0) return { earned, xp: 0 };

  const at = new Date().toISOString();
  const ops: WriteOp[] = [
    saveOp(
      'awards',
      earned.map((a) => ({ id: newId(), kind: a.kind, code: a.code, tier: a.tier, earnedAt: at })),
    ),
  ];
  for (const a of earned) {
    ops.push(...(await xpOps(db, a.kind, a.code, { amount: awardXp(a), at })));
  }
  await store.commit(ops);
  return { earned, xp: earned.reduce((n, a) => n + awardXp(a), 0) };
}

type AwardListener = (earned: AwardStatus[]) => void;
const listeners = new Set<AwardListener>();

/** Hears awards earned outside a workout (food answers, weigh-ins, setups) so they can be celebrated. */
export function onAwardsEarned(listener: AwardListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Like `checkAwardsQuietly`, and tells the toaster; for writes made on ordinary screens. */
export async function checkAwardsAndAnnounce(
  store: Pick<UserStore, 'db' | 'commit'>,
): Promise<void> {
  const { earned } = await checkAwardsQuietly(store);
  if (earned.length) for (const listener of listeners) listener(earned);
}

/** For callers whose own write already succeeded: an award check that fails must not undo or hide it. */
export const checkAwardsQuietly = (store: Pick<UserStore, 'db' | 'commit'>): Promise<AwardResult> =>
  checkAwards(store).catch(() => ({ earned: [], xp: 0 }));

export type AwardsView = { all: AwardStatus[]; earnedAt: Map<string, string> };

/** All 37 awards with progress, and when each earned one was won. Undefined while loading. */
export function useAwards(): AwardsView | undefined {
  const { db } = useStore();
  const data = useLiveQuery(async () => {
    const today = trainingDate(new Date());
    // Earned awards stay earned even if the numbers behind them later drop (a deleted workout).
    const earned = live(await db.awards.toArray());
    return { facts: await collectFacts(db, today), earned };
  }, [db]);
  return useMemo(() => {
    if (!data) return undefined;
    const earnedAt = new Map(data.earned.map((a) => [a.code, a.earnedAt]));
    const all = statuses(data.facts).map((s) =>
      earnedAt.has(s.code) ? { ...s, earned: true, fraction: 1 } : s,
    );
    return { all, earnedAt };
  }, [data]);
}
