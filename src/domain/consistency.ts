import { addDays, daysBetween, type IsoDate, weekStart } from './time';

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

export type ConsistencyCell = { date: IsoDate; level: ConsistencyLevel; future: boolean };

export type ConsistencyGrid = {
  /** One column per week, Monday first, the current week last. */
  weeks: ConsistencyCell[][];
  /** Days with a workout in the grid. */
  trainedDays: number;
  /** Days with anything logged, up to today. */
  activeDays: number;
};

export function consistencyGrid(
  activity: ReadonlyMap<string, DayActivity>,
  today: IsoDate,
  weeks: number,
): ConsistencyGrid {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  let trainedDays = 0;
  let activeDays = 0;
  const grid = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d);
      const future = daysBetween(today, date) > 0;
      const level = future ? 0 : consistencyLevel(activity.get(date));
      if (level >= 2) trainedDays++;
      if (level >= 1) activeDays++;
      return { date, level, future };
    }),
  );
  return { weeks: grid, trainedDays, activeDays };
}
