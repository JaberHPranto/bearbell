import type { FoodRating, ProteinAnswer } from '@shared/vocab.ts';
import { addDays, type IsoDate, isWeekend, weekDates, weekStart } from './time';

export type FoodEntry = {
  date: string;
  rating: FoodRating;
  protein: ProteinAnswer | null;
  tags: readonly string[];
};

/** Clean and mostly clean days count toward the weekly goal. A planned treat is neutral: it neither counts nor hurts. */
export const countsAsClean = (rating: FoodRating): boolean =>
  rating === 'clean' || rating === 'mostly';

/** Weekends open the check-in on "planned treat" (family meals), if the setting is on. */
export function defaultRating(date: IsoDate, weekendDefault: boolean): FoodRating | null {
  return weekendDefault && isWeekend(date) ? 'treat' : null;
}

/** The morning question: yesterday, if it hasn't been answered yet. */
export function pendingFoodDay(
  today: IsoDate,
  entries: readonly { date: string }[],
): IsoDate | null {
  const yesterday = addDays(today, -1);
  return entries.some((e) => e.date === yesterday) ? null : yesterday;
}

export type FoodDay = {
  date: IsoDate;
  rating: FoodRating | null;
  isToday: boolean;
  future: boolean;
};

export type FoodWeek = {
  days: FoodDay[];
  cleanDays: number;
  goal: number;
  goalMet: boolean;
  junkDays: number;
  treatDays: number;
};

/** One week of eating, Monday to Sunday, against the clean-day goal. */
export function foodWeek(
  entries: readonly FoodEntry[],
  today: IsoDate,
  goal: number,
  weekOf: IsoDate = today,
): FoodWeek {
  const byDate = new Map(entries.map((e) => [e.date, e.rating]));
  const days = weekDates(weekOf).map((date) => ({
    date,
    rating: byDate.get(date) ?? null,
    isToday: date === today,
    future: date > today,
  }));
  const ratings = days.flatMap((d) => (d.rating ? [d.rating] : []));
  const cleanDays = ratings.filter(countsAsClean).length;
  return {
    days,
    cleanDays,
    goal,
    goalMet: cleanDays >= goal,
    junkDays: ratings.filter((r) => r === 'junk').length,
    treatDays: ratings.filter((r) => r === 'treat').length,
  };
}

export type CleanWeek = { weekStart: IsoDate; cleanDays: number };

/** Clean (or mostly clean) days in each of the last `weeks` weeks, oldest first. */
export function cleanDaysPerWeek(
  entries: readonly FoodEntry[],
  today: IsoDate,
  weeks: number,
): CleanWeek[] {
  const thisWeek = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisWeek, -7 * (weeks - 1 - i));
    const end = addDays(start, 6);
    return {
      weekStart: start,
      cleanDays: entries.filter((e) => countsAsClean(e.rating) && e.date >= start && e.date <= end)
        .length,
    };
  });
}

export type FoodCell = { date: IsoDate; rating: FoodRating | null; future: boolean };

/** A grid for the food calendar: a column per week (oldest first), Monday to Sunday. */
export function foodCalendar(
  entries: readonly FoodEntry[],
  today: IsoDate,
  weeks: number,
): FoodCell[][] {
  const byDate = new Map(entries.map((e) => [e.date, e.rating]));
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d);
      return { date, rating: byDate.get(date) ?? null, future: date > today };
    }),
  );
}

export type TagCount = { tag: string; count: number };

/** How often each tag was used over the last `days` days, most used first. */
export function tagTrends(entries: readonly FoodEntry[], today: IsoDate, days: number): TagCount[] {
  const from = addDays(today, -(days - 1));
  const counts = new Map<string, number>();
  for (const e of entries) {
    if (e.date < from || e.date > today) continue;
    for (const tag of new Set(e.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Days with enough protein out of the days that were answered, over the last `days` days. */
export function proteinDays(
  entries: readonly FoodEntry[],
  today: IsoDate,
  days: number,
): { yes: number; answered: number } {
  const from = addDays(today, -(days - 1));
  const answered = entries.filter((e) => e.date >= from && e.date <= today && e.protein !== null);
  return { yes: answered.filter((e) => e.protein === 'yes').length, answered: answered.length };
}

/** For the settings editor: trims, drops blanks and duplicates (ignoring case), caps the count. */
export function cleanTagList(tags: readonly string[], max = 12): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().slice(0, 24);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result.slice(0, max);
}
