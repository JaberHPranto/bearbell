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
 * The flexible training week. Nothing about "missed" is stored: it follows from the plan, the
 * finished sessions and today's date, and a new week starts clean, so missed workouts expire on
 * their own at the end of the week. The only thing saved is an explicit skip (week_actions).
 *
 *   Mon  Tue  Wed  Thu  Fri
 *   Chest Back Legs Arms Chest·Back      the plan
 *   ✓     ✓    ✗    →                    Wednesday's Legs was missed; today is Thursday
 *
 * On Thursday you may do Arms (planned), Legs (missed: "do Legs instead"), or skip Legs. Doing
 * Legs on Thursday leaves Arms unfinished; it becomes the missed one when Thursday ends.
 */

export type PlannedRoutine = { id: string; name: string; weekday: number | null; position: number };

/** A finished session; `routineId` is null for an empty workout. */
export type FinishedSession = { routineId: string | null; trainingDate: string };

export type RoutineStatus =
  /** Finished this week, on any day. */
  | 'done'
  /** Skipped on purpose; not counted as missed. */
  | 'skipped'
  /** Planned for an earlier day this week and not done. Still available until the week ends. */
  | 'missed'
  /** Planned for today. */
  | 'today'
  /** Planned for a later day this week. */
  | 'upcoming'
  /** Not tied to a weekday (an extra); available any day. */
  | 'extra';

export type RoutineState = {
  routine: PlannedRoutine;
  status: RoutineStatus;
  /** The date it was first finished this week. */
  doneOn: IsoDate | null;
  /** The date it was planned for in this week, if it has a weekday. */
  plannedFor: IsoDate | null;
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
  /** Nothing planned (weekends: home). */
  | 'rest';

export type WeekDay = {
  date: IsoDate;
  weekday: Weekday;
  isToday: boolean;
  state: DayState;
  /** The routine planned for this day (the first, if several). */
  planned: PlannedRoutine | null;
  sessions: number;
};

export type Option = {
  state: RoutineState;
  /** What choosing it means: instead of today's, early, or an extra. */
  kind: 'missed' | 'early' | 'extra';
};

export type WeekPlan = {
  weekStart: IsoDate;
  days: WeekDay[];
  routines: RoutineState[];
  /** Days with at least one finished session; any workout counts toward the goal. */
  trainedDays: number;
  goal: number;
  goalMet: boolean;
  today: {
    /** Today's planned workout, if it's still to do. */
    planned: RoutineState | null;
    trainedToday: boolean;
    /** Everything else that can be done today: missed first, then later ones, then extras. */
    options: Option[];
  };
};

export type WeekInput = {
  today: IsoDate;
  /** Routines of the program that applies to this week. */
  routines: readonly PlannedRoutine[];
  /** Finished sessions; those outside this week are ignored. */
  sessions: readonly FinishedSession[];
  /** Routine ids skipped for this week. */
  skipped: ReadonlySet<string>;
  goal: number;
};

const byPlan = (a: PlannedRoutine, b: PlannedRoutine) =>
  (a.weekday ?? 99) - (b.weekday ?? 99) || a.position - b.position || a.id.localeCompare(b.id);

export function planWeek({ today, routines, sessions, skipped, goal }: WeekInput): WeekPlan {
  const start = weekStart(today);
  const dates = weekDates(today);
  const inWeek = new Set<string>(dates);
  const thisWeek = sessions.filter((s) => inWeek.has(s.trainingDate));
  const todayWeekday = weekday(today);

  const states: RoutineState[] = [...routines].sort(byPlan).map((routine) => {
    const doneOn =
      thisWeek
        .filter((s) => s.routineId === routine.id)
        .map((s) => s.trainingDate as IsoDate)
        .sort()[0] ?? null;
    const plannedFor =
      routine.weekday === null ? null : (addDays(start, routine.weekday - 1) as IsoDate);
    return {
      routine,
      doneOn,
      plannedFor,
      status: statusOf(routine, doneOn, skipped, todayWeekday),
    };
  });

  const days: WeekDay[] = dates.map((date) => {
    const dayWeekday = weekday(date);
    const planned = states.find((s) => s.routine.weekday === dayWeekday);
    const sessionsThatDay = thisWeek.filter((s) => s.trainingDate === date).length;
    return {
      date,
      weekday: dayWeekday,
      isToday: date === today,
      planned: planned?.routine ?? null,
      sessions: sessionsThatDay,
      state: dayState(date, today, sessionsThatDay, planned),
    };
  });

  const trainedDays = new Set(thisWeek.map((s) => s.trainingDate)).size;
  const todays = states.find((s) => s.status === 'today') ?? null;

  const options: Option[] = [
    ...states
      .filter((s) => s.status === 'missed')
      .map((state) => ({ state, kind: 'missed' as const })),
    ...states
      .filter((s) => s.status === 'upcoming')
      .map((state) => ({ state, kind: 'early' as const })),
    ...states
      .filter((s) => s.status === 'extra')
      .map((state) => ({ state, kind: 'extra' as const })),
  ];

  return {
    weekStart: start,
    days,
    routines: states,
    trainedDays,
    goal,
    goalMet: trainedDays >= goal,
    today: {
      planned: todays,
      trainedToday: thisWeek.some((s) => s.trainingDate === today),
      options,
    },
  };
}

function statusOf(
  routine: PlannedRoutine,
  doneOn: IsoDate | null,
  skipped: ReadonlySet<string>,
  todayWeekday: Weekday,
): RoutineStatus {
  if (doneOn) return 'done';
  if (skipped.has(routine.id)) return 'skipped';
  if (routine.weekday === null) return 'extra';
  if (routine.weekday < todayWeekday) return 'missed';
  return routine.weekday === todayWeekday ? 'today' : 'upcoming';
}

function dayState(
  date: IsoDate,
  today: IsoDate,
  sessions: number,
  planned: RoutineState | undefined,
): DayState {
  if (sessions > 0) return 'done';
  if (!planned) return 'rest';
  if (planned.status === 'done') return 'moved';
  if (planned.status === 'skipped') return 'skipped';
  if (date < today) return 'missed';
  return date === today ? 'today' : 'upcoming';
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
