import { daysBetween, type IsoDate } from './time';
import type { WeekPlan } from './week';

/*
 * The missed-day helper. When a planned workout was missed this week, which one would be best
 * to do today? The one left alone the longest (never done counts as longest); a missed workout
 * wins a tie over today's. Says nothing when today's own workout is the best choice, when
 * nothing was missed, or when you've already trained today. The choice stays with the person.
 */

export type MissedPick = {
  routineId: string;
  /** The missed day it comes from (to skip it). */
  weekday: number;
  name: string;
  /** Days since it was last done; null when it isn't in the phone's history. */
  daysAgo: number | null;
  /** Today's planned workout, which the pick would replace. */
  plannedName: string | null;
};

export function missedDayPick(
  plan: Pick<WeekPlan, 'planned' | 'today'>,
  lastDone: ReadonlyMap<string, IsoDate>,
  today: IsoDate,
): MissedPick | null {
  if (plan.today.trainedToday) return null;
  const missed = plan.planned.filter((d) => d.status === 'missed');
  if (missed.length === 0) return null;

  const planned = plan.today.planned;
  const candidates = [...missed, ...(planned ? [planned] : [])].map((state, order) => {
    const last = lastDone.get(state.routine.id);
    return {
      state,
      order,
      daysAgo: last ? Math.max(0, daysBetween(last, today)) : null,
      isMissed: state.status === 'missed',
    };
  });
  candidates.sort(
    (a, b) =>
      Number(a.daysAgo !== null) - Number(b.daysAgo !== null) ||
      (b.daysAgo ?? 0) - (a.daysAgo ?? 0) ||
      Number(b.isMissed) - Number(a.isMissed) ||
      a.order - b.order,
  );

  const top = candidates[0];
  if (!top?.isMissed) return null;
  return {
    routineId: top.state.routine.id,
    weekday: top.state.weekday,
    name: top.state.routine.name,
    daysAgo: top.daysAgo,
    plannedName: planned?.routine.name ?? null,
  };
}

/** The line shown when there is no AI (or before it answers). */
export function missedDayLine(pick: MissedPick): string {
  const lead =
    pick.daysAgo === null
      ? `${pick.name} was missed this week`
      : `${pick.name} was ${pick.daysAgo === 1 ? 'yesterday' : `${pick.daysAgo} days ago`}`;
  const tail = pick.plannedName ? `I'd do it instead of ${pick.plannedName}` : "I'd do it today";
  return `${lead}, ${tail}.`;
}
