import { addDays, type IsoDate, weekStart } from './time';

/** What each kind of event pays (architecture section 6a). Stored per event, so changing these never rewrites the past. */
export const XP = {
  workout: 100,
  pr: 25,
  goalWeek: 150,
  cleanDay: 10,
  medal: { bronze: 25, silver: 50, gold: 100, gem: 200 },
  badge: 50,
} as const;

/** Records paid per workout, so a day full of records doesn't distort levels. */
export const MAX_PAID_PRS = 3;

export const paidPrs = (count: number): number => Math.min(Math.max(count, 0), MAX_PAID_PRS);

/** XP needed to go from this level to the next: 250 × (n + 1). */
export const xpToNext = (level: number): number => 250 * (level + 1);

export type Level = {
  level: number;
  total: number;
  /** XP earned inside this level. */
  into: number;
  /** XP this level needs in all. */
  needed: number;
};

/** Level 1 starts at 0 XP; the total only ever goes up. */
export function levelFor(total: number): Level {
  const safe = Math.max(0, Math.floor(total));
  let level = 1;
  let left = safe;
  while (left >= xpToNext(level)) {
    left -= xpToNext(level);
    level += 1;
  }
  return { level, total: safe, into: left, needed: xpToNext(level) };
}

export const totalXp = (events: readonly { amount: number }[]): number =>
  events.reduce((sum, e) => sum + e.amount, 0);

/** The week's goal is hit once finished workouts reach it (a Saturday extra counts like any other). */
export const goalReached = (workoutsThisWeek: number, goal: number): boolean =>
  goal > 0 && workoutsThisWeek >= goal;

export type GoalStreak = {
  /** Consecutive goal weeks up to now. A week still in progress never breaks it. */
  current: number;
  best: number;
  /** Whether this week's goal is already hit. */
  hitThisWeek: boolean;
};

/**
 * Streaks count weeks that hit the goal, so rest days never break one. `goalWeeks` are the
 * Mondays of weeks that earned the goal bonus. The streak is alive through this week as long
 * as last week was hit; it ends only when a whole week passes without hitting the goal.
 */
export function goalStreak(goalWeeks: readonly string[], today: IsoDate): GoalStreak {
  const hit = new Set(goalWeeks);
  const thisWeek = weekStart(today);
  const hitThisWeek = hit.has(thisWeek);

  let current = 0;
  let cursor = hitThisWeek ? thisWeek : addDays(thisWeek, -7);
  while (hit.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -7);
  }

  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const week of [...hit].sort()) {
    run = previous !== null && addDays(previous as IsoDate, 7) === week ? run + 1 : 1;
    best = Math.max(best, run);
    previous = week;
  }
  return { current, best, hitThisWeek };
}
