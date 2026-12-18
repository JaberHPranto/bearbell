import { addMonths, daysInMonth, type Month, monthOf } from './consistency';
import { MUSCLE_GROUPS, type MuscleGroup } from './exercises';
import { addDays, daysBetween, type IsoDate, isoDate, weekStart } from './time';
import type { LoggedSet } from './volume';

/**
 * The time windows the Stats tab can show. Weeks start on Monday; "2 weeks" is last week plus
 * this week; "Month" is a calendar month; "3 months" is three calendar months ending with the
 * chosen one. `offset` 0 is the window holding today, -1 the one before it, and so on.
 */
export type PeriodKind = 'week' | 'fortnight' | 'month' | 'quarter';

export const PERIOD_KINDS: readonly PeriodKind[] = ['week', 'fortnight', 'month', 'quarter'];

export type Period = { kind: PeriodKind; offset: number; start: IsoDate; end: IsoDate };

// ISO dates compare as strings, so Math.min/max do not apply.
const earlier = (a: IsoDate, b: IsoDate) => (a < b ? a : b);
const later = (a: IsoDate, b: IsoDate) => (a > b ? a : b);

const monthStart = (month: Month) => isoDate(`${month}-01`);
const monthEnd = (month: Month) =>
  isoDate(`${month}-${String(daysInMonth(month)).padStart(2, '0')}`);

export function periodAt(kind: PeriodKind, today: IsoDate, offset: number): Period {
  const monday = weekStart(today);
  switch (kind) {
    case 'week': {
      const start = addDays(monday, 7 * offset);
      return { kind, offset, start, end: addDays(start, 6) };
    }
    case 'fortnight': {
      const start = addDays(monday, -7 + 14 * offset);
      return { kind, offset, start, end: addDays(start, 13) };
    }
    case 'month': {
      const month = addMonths(monthOf(today), offset);
      return { kind, offset, start: monthStart(month), end: monthEnd(month) };
    }
    case 'quarter': {
      const last = addMonths(monthOf(today), 3 * offset);
      return { kind, offset, start: monthStart(addMonths(last, -2)), end: monthEnd(last) };
    }
  }
}

/** The same kind of window just before this one. */
export const previousPeriod = (p: Period, today: IsoDate) => periodAt(p.kind, today, p.offset - 1);

/**
 * What to compare this window with. A finished window is compared with the whole one before it;
 * the current one only with the same number of days at the start of the one before ("so far"),
 * so 18 days of December are not measured against all of November.
 */
export function comparisonPeriod(p: Period, today: IsoDate): { period: Period; soFar: boolean } {
  const before = previousPeriod(p, today);
  if (p.offset !== 0 || today >= p.end) return { period: before, soFar: false };
  const elapsed = daysBetween(p.start, today);
  const end = addDays(before.start, elapsed);
  return { period: { ...before, end: earlier(end, before.end) }, soFar: true };
}

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const monthShort = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
const asDate = (d: IsoDate) => new Date(`${d}T00:00:00Z`);
const fmt = (f: Intl.DateTimeFormat, d: IsoDate) => f.format(asDate(d));

function span(start: IsoDate, end: IsoDate): string {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const dm = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return sameMonth
    ? `${Number(start.slice(8))}–${fmt(dm, end)}`
    : `${fmt(dm, start)} – ${fmt(dm, end)}`;
}

/** A heading for the window, e.g. "This week", "Last week", "November", "Oct – Dec". */
export function periodTitle(p: Period): string {
  switch (p.kind) {
    case 'week':
      return p.offset === 0 ? 'This week' : p.offset === -1 ? 'Last week' : span(p.start, p.end);
    case 'fortnight':
      return p.offset === 0 ? 'Last 2 weeks' : span(p.start, p.end);
    case 'month':
      return p.offset === 0 ? 'This month' : fmt(monthName, p.start);
    case 'quarter':
      return `${fmt(monthShort, p.start)} – ${fmt(monthShort, p.end)}`;
  }
}

/** The dates under the heading, e.g. "14–20 Dec", "December 2026". */
export function periodDates(p: Period): string {
  if (p.kind === 'month') return `${fmt(monthName, p.start)} ${p.start.slice(0, 4)}`;
  if (p.kind === 'quarter') return p.end.slice(0, 4);
  return span(p.start, p.end);
}

/** What "the one before" is called in comparisons, whole and up to the same point. */
export const PREVIOUS_NAME: Record<PeriodKind, { whole: string; soFar: string }> = {
  week: { whole: 'the week before', soFar: 'this point last week' },
  fortnight: { whole: 'the 2 weeks before', soFar: 'this point in the 2 weeks before' },
  month: { whole: 'the month before', soFar: 'this point last month' },
  quarter: { whole: 'the 3 months before', soFar: 'this point in the 3 months before' },
};

const inPeriod = (d: IsoDate, p: Period) => d >= p.start && d <= p.end;

export type PeriodTotals = { volumeKg: number; workouts: number; sets: number };

/** Working-set volume, training days and working sets inside the window. */
export function periodTotals(sets: readonly LoggedSet[], p: Period): PeriodTotals {
  let volumeKg = 0;
  let count = 0;
  const days = new Set<IsoDate>();
  for (const s of sets) {
    if (!inPeriod(s.trainingDate, p)) continue;
    days.add(s.trainingDate);
    if (s.kind !== 'working') continue;
    volumeKg += s.weightKg * s.reps;
    count++;
  }
  return { volumeKg: Math.round(volumeKg * 100) / 100, workouts: days.size, sets: count };
}

/** Change from `before` to `now` as a whole percent, or null when there is nothing to compare. */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}

export type VolumeBucket = {
  /** First day the bucket covers. */
  date: IsoDate;
  /** "M", "14", "Nov"…; empty when the axis would be too crowded to show every one. */
  label: string;
  volumeKg: number;
  /** The bucket holds today. */
  today: boolean;
  /** The bucket starts after today. */
  future: boolean;
};

const WEEKDAY_INITIAL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Volume bars for the window: one per day for a week, 2 weeks or a month, one per week (by its
 * Monday) for 3 months.
 */
export function volumeBuckets(
  sets: readonly LoggedSet[],
  p: Period,
  today: IsoDate,
): VolumeBucket[] {
  const byDay = p.kind !== 'quarter';
  const keys: IsoDate[] = [];
  if (byDay) {
    for (let d = p.start; d <= p.end; d = addDays(d, 1)) keys.push(d);
  } else {
    for (let d = weekStart(p.start); d <= p.end; d = addDays(d, 7)) keys.push(d);
  }
  const totals = new Map<IsoDate, number>(keys.map((k) => [k, 0]));
  for (const s of sets) {
    if (s.kind !== 'working' || !inPeriod(s.trainingDate, p)) continue;
    const key = byDay ? s.trainingDate : weekStart(s.trainingDate);
    const now = totals.get(key);
    if (now !== undefined) totals.set(key, now + s.weightKg * s.reps);
  }
  let lastMonth = '';
  return keys.map((date, i) => {
    const last = byDay ? date : addDays(date, 6);
    let label = '';
    if (p.kind === 'week') label = WEEKDAY_INITIAL[i] ?? '';
    else if (p.kind === 'fortnight') label = i % 7 === 0 ? String(Number(date.slice(8))) : '';
    else if (p.kind === 'month') label = i % 7 === 0 ? String(i + 1) : '';
    else {
      // Name each month once, under the first week that falls in it.
      const shown = later(date, p.start);
      const month = shown.slice(0, 7);
      if (month !== lastMonth) label = fmt(monthShort, shown);
      lastMonth = month;
    }
    return {
      date,
      label,
      volumeKg: Math.round((totals.get(date) ?? 0) * 100) / 100,
      today: today >= date && today <= last,
      future: date > today,
    };
  });
}

/** Weekly working sets per muscle group that count as "enough": the common 10–20 guideline. */
export const WEEKLY_SET_TARGET = { low: 10, high: 20 } as const;

export type MuscleStatus = 'none' | 'low' | 'on' | 'high';

export type MuscleWeek = {
  group: MuscleGroup;
  /** Working sets in the window (main muscle only). */
  sets: number;
  /** Sets per week: the window's sets for a week, else an average over the weeks trained. */
  perWeek: number;
  status: MuscleStatus;
};

const GROUP_OF = new Map(
  (Object.entries(MUSCLE_GROUPS) as [MuscleGroup, readonly string[]][]).flatMap(([group, ms]) =>
    ms.map((m) => [m, group] as const),
  ),
);

/** The muscle group a muscle belongs to (Chest, Back, …). */
export const groupOfMuscle = (muscle: string): MuscleGroup | undefined => GROUP_OF.get(muscle);

/**
 * How many weeks the window's sets are spread over, for averaging. Stops at today and starts no
 * earlier than the first workout ever, so a new account or the current month is not diluted by
 * days that could not have had training. A single week always counts as one.
 */
export function weeksCovered(p: Period, today: IsoDate, firstWorkout: IsoDate | null): number {
  if (p.kind === 'week') return 1;
  const from = firstWorkout ? later(firstWorkout, p.start) : p.start;
  const to = earlier(today, p.end);
  const days = daysBetween(from, to) + 1;
  return days <= 7 ? 1 : days / 7;
}

export function muscleStatus(perWeek: number): MuscleStatus {
  if (perWeek <= 0) return 'none';
  if (perWeek < WEEKLY_SET_TARGET.low) return 'low';
  if (perWeek > WEEKLY_SET_TARGET.high) return 'high';
  return 'on';
}

/**
 * Working sets per muscle group (by each exercise's main muscle) in the window, as sets per
 * week against the target. Every group is listed in body order so a missed one shows as 0.
 */
export function muscleWeeks(
  sets: readonly LoggedSet[],
  p: Period,
  today: IsoDate,
  firstWorkout: IsoDate | null,
): MuscleWeek[] {
  const counts = new Map<MuscleGroup, number>(
    (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((g) => [g, 0]),
  );
  for (const s of sets) {
    if (s.kind !== 'working' || !inPeriod(s.trainingDate, p)) continue;
    const group = GROUP_OF.get(s.muscle);
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  const weeks = weeksCovered(p, today, firstWorkout);
  return [...counts.entries()].map(([group, n]) => {
    const perWeek = Math.round((n / weeks) * 10) / 10;
    return { group, sets: n, perWeek, status: muscleStatus(perWeek) };
  });
}

/** The earliest training date among the sets, or null when there are none. */
export function firstTrainingDate(sets: readonly LoggedSet[]): IsoDate | null {
  let first: IsoDate | null = null;
  for (const s of sets) if (!first || s.trainingDate < first) first = s.trainingDate;
  return first;
}
