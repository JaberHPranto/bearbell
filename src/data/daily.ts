import { DEFAULT_SLIP_TAGS, DEFAULT_WIN_TAGS } from '@db/schema';
import type { FoodRating, ProteinAnswer } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { countsAsClean, type FoodEntry } from '@/domain/food';
import { checkAwardsAndAnnounce } from './awards';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { removeOp, saveOp } from './sync/local-writes';
import type { RowOf } from './sync/tables';
import { cleanDayXp } from './xp';

export type DailyLog = RowOf<'dailyLogs'>;
export type FoodLog = RowOf<'foodLogs'>;

/** Food and check-in settings, with defaults for a settings row made before they existed. */
export type FoodSettings = {
  cleanGoal: number;
  weekendFoodDefault: boolean;
  foodCheckinTime: string;
  slipTags: string[];
  winTags: string[];
};

export function useFoodSettings(): FoodSettings | undefined {
  const { db, userId } = useStore();
  return useLiveQuery(async () => {
    const s = await db.settings.get(userId);
    return {
      cleanGoal: s?.cleanGoal ?? 5,
      weekendFoodDefault: s?.weekendFoodDefault ?? true,
      foodCheckinTime: s?.foodCheckinTime ?? '08:00:00',
      slipTags: s?.slipTags ?? [...DEFAULT_SLIP_TAGS],
      winTags: s?.winTags ?? [...DEFAULT_WIN_TAGS],
    };
  }, [db, userId]);
}

export async function updateFoodSettings(
  store: UserStore,
  changes: Partial<FoodSettings>,
): Promise<void> {
  const current = await store.db.settings.get(store.userId);
  if (current) await store.save('settings', [{ ...current, ...changes }]);
}

// ── Daily log ────────────────────────────────────────────────────────────────────────────

const liveByDate = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.find((r) => r.deletedAt === null);

export function useDailyLog(date: string): DailyLog | null | undefined {
  const { db } = useStore();
  return useLiveQuery(
    async () => liveByDate(await db.dailyLogs.where('date').equals(date).toArray()) ?? null,
    [db, date],
  );
}

export type DailyPatch = Partial<
  Pick<DailyLog, 'quality' | 'energy' | 'sleep' | 'soreness' | 'note'>
>;

/** Edits the day's check-in in place (creating it on first answer). */
export async function saveDailyLog(
  store: UserStore,
  date: string,
  patch: DailyPatch,
): Promise<void> {
  const existing = liveByDate(await store.db.dailyLogs.where('date').equals(date).toArray());
  await store.save('dailyLogs', [
    existing
      ? { ...existing, ...patch }
      : {
          id: newId(),
          date,
          quality: null,
          energy: null,
          sleep: null,
          soreness: null,
          note: null,
          ...patch,
        },
  ]);
}

// ── Food ─────────────────────────────────────────────────────────────────────────────────

/** All food logs on the phone (the last 12 weeks and anything newer), newest first. */
export function useFoodLogs(): FoodLog[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const rows = (await db.foodLogs.toArray()).filter((r) => r.deletedAt === null);
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [db]);
}

export const toFoodEntries = (logs: readonly FoodLog[]): FoodEntry[] =>
  logs.map((l) => ({ date: l.date, rating: l.rating, protein: l.protein, tags: l.tags }));

export type FoodPatch = Partial<{
  rating: FoodRating;
  protein: ProteinAnswer | null;
  tags: string[];
  note: string | null;
}>;

/** Edits the day's food check-in in place; the first save needs a rating. */
export async function saveFoodLog(store: UserStore, date: string, patch: FoodPatch): Promise<void> {
  const existing = liveByDate(await store.db.foodLogs.where('date').equals(date).toArray());
  if (!existing && !patch.rating) return;
  const row = existing
    ? { ...existing, ...patch }
    : {
        id: newId(),
        date,
        rating: patch.rating as FoodRating,
        protein: null,
        tags: [],
        note: null,
        ...patch,
      };
  await store.commit([
    saveOp('foodLogs', [row]),
    ...(await cleanDayXp(store.db, date, countsAsClean(row.rating), new Date().toISOString())),
  ]);
  await checkAwardsAndAnnounce(store);
}

/** Takes a day's answer back (the day can be answered again later), with the XP it paid. */
export async function clearFoodLog(store: UserStore, log: FoodLog): Promise<void> {
  await store.commit([
    removeOp('foodLogs', [log.id]),
    ...(await cleanDayXp(store.db, log.date, false, new Date().toISOString())),
  ]);
}

/**
 * The day's food log read once when a form opens (null: none yet, undefined: still loading).
 * A form must start from what is saved right now, not from a live query that may not have
 * caught up with a write made a moment ago.
 */
export function useFoodLogOnce(date: string): FoodLog | null | undefined {
  const { db } = useStore();
  const [log, setLog] = useState<FoodLog | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    db.foodLogs
      .where('date')
      .equals(date)
      .toArray()
      .then((rows) => alive && setLog(liveByDate(rows) ?? null));
    return () => {
      alive = false;
    };
  }, [db, date]);
  return log;
}
