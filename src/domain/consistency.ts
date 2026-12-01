import { addDays, daysBetween, type IsoDate, isoDate, weekday } from './time';

/** What was logged on one day. */
export type DayActivity = { workouts: number; checkIn: boolean; food: boolean };

/**
 * How full a day was: 0 nothing, 1 only a check-in or food answer, 2 a workout, 3 a workout
 * with both the check-in and food answered (the whole routine done).
 */
export type ConsistencyLevel = 0 | 1 | 2 | 3;

export function consistencyLevel(day: DayActivity | undefined): ConsistencyLevel {
  if (!day) return 0;
  if (day.workouts > 0) return day.checkIn && day.food ? 3 : 2;
  return day.checkIn || day.food ? 1 : 0;
}

/** A calendar month as "YYYY-MM". */
export type Month = string & { readonly __brand: 'Month' };

export const monthOf = (date: IsoDate): Month => date.slice(0, 7) as Month;

export function addMonths(month: Month, by: number): Month {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}` as Month;
}

export function daysInMonth(month: Month): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export type DayCell = { date: IsoDate; day: number; level: ConsistencyLevel; future: boolean };

export type MonthView = {
  month: Month;
  /** Weeks Monday to Sunday; null pads the days outside the month. */
  weeks: (DayCell | null)[][];
  trainedDays: number;
  /** Days with anything logged, up to today. */
  activeDays: number;
};

export function monthView(
  activity: ReadonlyMap<string, DayActivity>,
  month: Month,
  today: IsoDate,
): MonthView {
  const first = isoDate(`${month}-01`);
  const cells: (DayCell | null)[] = Array.from({ length: weekday(first) - 1 }, () => null);
  let trainedDays = 0;
  let activeDays = 0;
  for (let d = 0; d < daysInMonth(month); d++) {
    const date = addDays(first, d);
    const future = daysBetween(today, date) > 0;
    const level = future ? 0 : consistencyLevel(activity.get(date));
    if (level >= 2) trainedDays++;
    if (level >= 1) activeDays++;
    cells.push({ date, day: d + 1, level, future });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  return { month, weeks, trainedDays, activeDays };
}

/** The twelve months of a year, each as a small calendar. */
export function yearView(
  activity: ReadonlyMap<string, DayActivity>,
  year: number,
  today: IsoDate,
): MonthView[] {
  return Array.from({ length: 12 }, (_, i) =>
    monthView(activity, `${year}-${String(i + 1).padStart(2, '0')}` as Month, today),
  );
}
