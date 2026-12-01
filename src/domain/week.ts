import type { Muscle } from '@shared/vocab.ts';
import { MUSCLE_GROUPS, type MuscleGroup } from './exercises';
import {
  addDays,
  daysBetween,
  type IsoDate,
  type Weekday,
  weekDates,
  weekday,
  weekStart,
} from './time';

/*
 * The flexible training week. Nothing about "missed" is stored: it follows from the program's
 * days, the finished sessions and today's date, and a new week starts clean, so missed days
 * expire on their own at the end of the week. The only thing saved is an explicit skip of a day
 * (week_actions).
 *
 *   Mon   Tue  Wed  Thu    Fri
 *   Upper Lower ·   Upper  Lower      the program's days (one routine per day, reusable)
 *   ✓     ✗         →                 Tuesday's Lower was missed; today is Thursday
 *
 * A session of a routine fills that routine's day: today's if it's planned today, otherwise
 * its earliest open day this week (missed days come first, being earlier). Doing Lower on
 * Thursday fills Tuesday and leaves Thursday's Upper to do. A session that fills no day (an
 * empty workout, a focus, a routine not in the plan) is an extra: it still counts for the goal.
 * A skipped day that gets done anyway counts as done.
 */

/** A routine as the week needs it. */
export type RoutineRef = { id: string; name: string };

/** One of the program's days: a routine on a weekday. A weekday with none is rest. */
export type PlannedDay = { weekday: Weekday; routine: RoutineRef };

/** A finished session; `routineId` is null for an empty or focus workout. */
export type FinishedSession = { routineId: string | null; trainingDate: string };

export type DayStatus =
  /** A session of its routine was finished this week, on this day or another. */
  | 'done'
  /** Skipped on purpose; not counted as missed. */
  | 'skipped'
  /** An earlier day this week, not done. Still available until the week ends. */
  | 'missed'
  | 'today'
  | 'upcoming';

/** A planned day this week and where it stands. */
export type DayPlan = {
  weekday: Weekday;
  date: IsoDate;
  routine: RoutineRef;
  status: DayStatus;
  /** The date of the session that filled it. */
  doneOn: IsoDate | null;
};

export type DayState =
  /** A session was finished on this day. */
  | 'done'
  /** Its planned workout was done on another day. */
  | 'moved'
  | 'missed'
  | 'skipped'
  | 'today'
  | 'upcoming'
  /** Nothing planned. */
  | 'rest';

export type WeekDay = {
  date: IsoDate;
  weekday: Weekday;
  isToday: boolean;
  state: DayState;
  /** The day's plan, if a routine is placed on it. */
  plan: DayPlan | null;
  sessions: number;
};

export type Option = {
  day: DayPlan;
  /** What choosing it means: a missed day instead of today's, or a later day early. */
  kind: 'missed' | 'early';
};

export type WeekPlan = {
  weekStart: IsoDate;
  /** Monday to Sunday. */
  days: WeekDay[];
  /** The planned days, Monday first. */
  planned: DayPlan[];
  /** Days with at least one finished session; any workout counts toward the goal. */
  trainedDays: number;
  goal: number;
  goalMet: boolean;
  today: {
    /** Today's planned day, if it's still to do. */
    planned: DayPlan | null;
    trainedToday: boolean;
    /** Other planned days that can be done today: missed first, then later ones. */
    options: Option[];
  };
};

export type WeekInput = {
  today: IsoDate;
  /** The program's days (at most one per weekday). */
  days: readonly PlannedDay[];
  /** Finished sessions; those outside this week are ignored. */
  sessions: readonly FinishedSession[];
  /** Weekdays skipped this week. */
  skipped: ReadonlySet<number>;
  goal: number;
};

/** Which planned day each of this week's sessions fills (by weekday), in the order done. */
export function fillDays(
  days: readonly { weekday: number; date: IsoDate; routineId: string; skipped: boolean }[],
  sessions: readonly FinishedSession[],
): Map<number, IsoDate> {
  const filled = new Map<number, IsoDate>();
  const ordered = [...sessions].sort((a, b) => a.trainingDate.localeCompare(b.trainingDate));
  for (const s of ordered) {
    // Its own day first, then open days in order, then a skipped one (done anyway is done).
    const open = days
      .filter((d) => d.routineId === s.routineId && !filled.has(d.weekday))
      .sort((a, b) => Number(a.skipped) - Number(b.skipped) || a.weekday - b.weekday);
    const pick = open.find((d) => d.date === s.trainingDate) ?? open[0];
    if (pick) filled.set(pick.weekday, s.trainingDate as IsoDate);
  }
  return filled;
}

export function planWeek({ today, days, sessions, skipped, goal }: WeekInput): WeekPlan {
  const start = weekStart(today);
  const dates = weekDates(today);
  const inWeek = new Set<string>(dates);
  const thisWeek = sessions.filter((s) => inWeek.has(s.trainingDate));

  const placed = [...days]
    .sort((a, b) => a.weekday - b.weekday)
    .map((d) => ({
      ...d,
      date: addDays(start, d.weekday - 1),
      routineId: d.routine.id,
      skipped: skipped.has(d.weekday),
    }));
  const filled = fillDays(placed, thisWeek);

  const planned: DayPlan[] = placed.map((d) => {
    const doneOn = filled.get(d.weekday) ?? null;
    return {
      weekday: d.weekday,
      date: d.date,
      routine: d.routine,
      doneOn,
      status: doneOn
        ? 'done'
        : d.skipped
          ? 'skipped'
          : d.date < today
            ? 'missed'
            : d.date === today
              ? 'today'
              : 'upcoming',
    };
  });

  const calendar: WeekDay[] = dates.map((date) => {
    const dayWeekday = weekday(date);
    const plan = planned.find((p) => p.weekday === dayWeekday) ?? null;
    const sessionsThatDay = thisWeek.filter((s) => s.trainingDate === date).length;
    return {
      date,
      weekday: dayWeekday,
      isToday: date === today,
      plan,
      sessions: sessionsThatDay,
      state: dayState(sessionsThatDay, plan),
    };
  });

  const trainedDays = new Set(thisWeek.map((s) => s.trainingDate)).size;
  const options: Option[] = [
    ...planned
      .filter((d) => d.status === 'missed')
      .map((day) => ({ day, kind: 'missed' as const })),
    ...planned
      .filter((d) => d.status === 'upcoming')
      .map((day) => ({ day, kind: 'early' as const })),
  ];

  return {
    weekStart: start,
    days: calendar,
    planned,
    trainedDays,
    goal,
    goalMet: trainedDays >= goal,
    today: {
      planned: planned.find((d) => d.status === 'today') ?? null,
      trainedToday: thisWeek.some((s) => s.trainingDate === today),
      options,
    },
  };
}

function dayState(sessions: number, plan: DayPlan | null): DayState {
  if (sessions > 0) return 'done';
  if (!plan) return 'rest';
  if (plan.status === 'done') return 'moved';
  return plan.status;
}

// ── How long since each muscle group was trained ─────────────────────────────────────────

export type TrainedMuscle = { trainingDate: string; muscle: Muscle };

export type Recency = { group: MuscleGroup; daysAgo: number | null };

/**
 * Days since each group's primary muscle was last trained (0 = today), null if it isn't in
 * the data. "Legs last trained 8 days ago" comes from here.
 */
export function muscleRecency(entries: readonly TrainedMuscle[], today: IsoDate): Recency[] {
  return (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((group) => {
    const muscles = MUSCLE_GROUPS[group] as readonly Muscle[];
    const last = entries
      .filter((e) => muscles.includes(e.muscle) && e.trainingDate <= today)
      .map((e) => e.trainingDate)
      .sort()
      .at(-1);
    return { group, daysAgo: last ? daysBetween(last as IsoDate, today) : null };
  });
}
