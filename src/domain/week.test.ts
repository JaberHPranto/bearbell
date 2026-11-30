import { describe, expect, it } from 'vitest';
import type { IsoDate } from './time';
import {
  type FinishedSession,
  muscleRecency,
  type PlannedRoutine,
  planWeek,
  type WeekPlan,
} from './week';

// Week of Monday 30 Nov 2026 → Sunday 6 Dec.
const MON = '2026-11-30' as IsoDate;
const date = (offset: number) => {
  const d = new Date(`${MON}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10) as IsoDate;
};
const [mon, tue, wed, thu, fri, sat, sun] = [0, 1, 2, 3, 4, 5, 6].map(date) as [
  IsoDate,
  IsoDate,
  IsoDate,
  IsoDate,
  IsoDate,
  IsoDate,
  IsoDate,
];

const chest: PlannedRoutine = { id: 'chest', name: 'Chest · Biceps', weekday: 1, position: 0 };
const back: PlannedRoutine = { id: 'back', name: 'Back · Triceps', weekday: 2, position: 1 };
const legs: PlannedRoutine = { id: 'legs', name: 'Legs', weekday: 3, position: 2 };
const arms: PlannedRoutine = { id: 'arms', name: 'Arms', weekday: 4, position: 3 };
const chestBack: PlannedRoutine = {
  id: 'chestback',
  name: 'Chest · Back',
  weekday: 5,
  position: 4,
};
const fiveDay = [chest, back, legs, arms, chestBack];

const did = (routine: PlannedRoutine | null, on: IsoDate): FinishedSession => ({
  routineId: routine?.id ?? null,
  trainingDate: on,
});

function week(
  today: IsoDate,
  sessions: FinishedSession[] = [],
  over: { routines?: PlannedRoutine[]; skipped?: string[]; goal?: number } = {},
): WeekPlan {
  return planWeek({
    today,
    routines: over.routines ?? fiveDay,
    sessions,
    skipped: new Set(over.skipped ?? []),
    goal: over.goal ?? 5,
  });
}

const status = (plan: WeekPlan, id: string) =>
  plan.routines.find((r) => r.routine.id === id)?.status;
const dayStates = (plan: WeekPlan) => plan.days.map((d) => d.state);
const optionIds = (plan: WeekPlan) =>
  plan.today.options.map((o) => `${o.kind}:${o.state.routine.id}`);

describe('a normal week', () => {
  it('Monday morning: today is Chest, the rest are upcoming', () => {
    const plan = week(mon);
    expect(plan.weekStart).toBe(mon);
    expect(plan.today.planned?.routine.id).toBe('chest');
    expect(plan.routines.map((r) => r.status)).toEqual([
      'today',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
    ]);
    expect(dayStates(plan)).toEqual([
      'today',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
      'rest',
      'rest',
    ]);
    expect(optionIds(plan)).toEqual(['early:back', 'early:legs', 'early:arms', 'early:chestback']);
  });

  it('Friday evening with everything done: goal met, nothing left to suggest', () => {
    const plan = week(
      fri,
      [mon, tue, wed, thu, fri].map((d, i) => did(fiveDay[i] ?? null, d)),
    );
    expect(plan.trainedDays).toBe(5);
    expect(plan.goalMet).toBe(true);
    expect(plan.today.planned).toBeNull();
    expect(plan.today.trainedToday).toBe(true);
    expect(plan.today.options).toEqual([]);
    expect(dayStates(plan)).toEqual(['done', 'done', 'done', 'done', 'done', 'rest', 'rest']);
  });
});

describe('missed workouts', () => {
  const missedWednesday = [did(chest, mon), did(back, tue)];

  it('Thursday after missing Wednesday: Arms is today, Legs can be done instead', () => {
    const plan = week(thu, missedWednesday);
    expect(status(plan, 'legs')).toBe('missed');
    expect(plan.today.planned?.routine.id).toBe('arms');
    expect(optionIds(plan)).toEqual(['missed:legs', 'early:chestback']);
    expect(dayStates(plan).slice(0, 5)).toEqual(['done', 'done', 'missed', 'today', 'upcoming']);
  });

  it('doing Legs on Thursday: Arms is not done yet, and becomes the missed one on Friday', () => {
    const swapped = [...missedWednesday, did(legs, thu)];

    const thursday = week(thu, swapped);
    expect(status(thursday, 'legs')).toBe('done');
    expect(status(thursday, 'arms')).toBe('today');
    expect(thursday.today.trainedToday).toBe(true);
    expect(dayStates(thursday).slice(0, 5)).toEqual(['done', 'done', 'moved', 'done', 'upcoming']);

    const friday = week(fri, swapped);
    expect(status(friday, 'arms')).toBe('missed');
    expect(friday.today.planned?.routine.id).toBe('chestback');
    expect(optionIds(friday)).toEqual(['missed:arms']);
    expect(friday.trainedDays).toBe(3);
  });

  it('a missed workout is still there on the weekend', () => {
    const plan = week(sat, [did(chest, mon), did(back, tue), did(legs, wed), did(chestBack, fri)]);
    expect(status(plan, 'arms')).toBe('missed');
    expect(plan.today.planned).toBeNull();
    expect(optionIds(plan)).toEqual(['missed:arms']);
    expect(dayStates(plan)).toEqual(['done', 'done', 'done', 'missed', 'done', 'rest', 'rest']);
  });

  it('expires at the end of the week: the next week starts clean', () => {
    const lastWeek = [did(chest, mon), did(back, tue)]; // Wed–Fri missed
    const nextMonday = date(7);
    const plan = week(nextMonday, lastWeek);
    expect(plan.weekStart).toBe(nextMonday);
    expect(plan.routines.map((r) => r.status)).toEqual([
      'today',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
    ]);
    expect(plan.trainedDays).toBe(0);
    expect(plan.today.options.every((o) => o.kind === 'early')).toBe(true);
  });
});

describe('skipping', () => {
  it('a skipped workout is not missed, not offered, and not counted against anything', () => {
    const plan = week(thu, [did(chest, mon), did(back, tue)], { skipped: ['legs'] });
    expect(status(plan, 'legs')).toBe('skipped');
    expect(optionIds(plan)).toEqual(['early:chestback']);
    expect(dayStates(plan).slice(0, 5)).toEqual(['done', 'done', 'skipped', 'today', 'upcoming']);
  });

  it('doing a workout that was skipped still marks it done', () => {
    const plan = week(thu, [did(legs, thu)], { skipped: ['legs'] });
    expect(status(plan, 'legs')).toBe('done');
  });
});

describe('the weekly goal', () => {
  it('counts training days, so two sessions in a day count once', () => {
    const plan = week(wed, [did(chest, mon), did(null, mon), did(back, tue)]);
    expect(plan.trainedDays).toBe(2);
    expect(plan.goalMet).toBe(false);
  });

  it('any workout counts, including an empty one and a Saturday extra', () => {
    const plan = week(sat, [
      did(chest, mon),
      did(back, tue),
      did(legs, wed),
      did(arms, thu),
      did(null, sat),
    ]);
    expect(plan.trainedDays).toBe(5);
    expect(plan.goalMet).toBe(true);
    expect(dayStates(plan)[5]).toBe('done');
  });

  it('follows the goal of the active program', () => {
    const fourDay = [chest, back, legs, arms];
    const sessions = [did(chest, mon), did(back, tue), did(legs, wed), did(arms, thu)];
    expect(week(thu, sessions, { routines: fourDay, goal: 4 }).goalMet).toBe(true);
    expect(week(thu, sessions, { goal: 5 }).goalMet).toBe(false);
  });

  it('ignores sessions from other weeks', () => {
    const plan = week(wed, [did(chest, date(-7)), did(back, date(7))]);
    expect(plan.trainedDays).toBe(0);
    expect(status(plan, 'chest')).toBe('missed');
  });
});

describe('unscheduled routines and weekends', () => {
  const stretch: PlannedRoutine = { id: 'stretch', name: 'Mobility', weekday: null, position: 9 };

  it('offers a routine without a weekday as an extra, any day', () => {
    const plan = week(wed, [], { routines: [...fiveDay, stretch] });
    expect(status(plan, 'stretch')).toBe('extra');
    expect(optionIds(plan).at(-1)).toBe('extra:stretch');
    expect(plan.days.every((d) => d.planned?.id !== 'stretch')).toBe(true);
  });

  it('shows the weekend as rest when nothing is planned', () => {
    const plan = week(
      sun,
      fiveDay.map((r, i) => did(r, date(i))),
    );
    expect(plan.today.planned).toBeNull();
    expect(dayStates(plan).slice(5)).toEqual(['rest', 'rest']);
    expect(plan.days[6]?.isToday).toBe(true);
  });

  it('handles a week with no routines at all', () => {
    const plan = week(wed, [], { routines: [] });
    expect(plan.days.map((d) => d.state)).toEqual([
      'rest',
      'rest',
      'rest',
      'rest',
      'rest',
      'rest',
      'rest',
    ]);
    expect(plan.today.planned).toBeNull();
    expect(plan.today.options).toEqual([]);
  });
});

describe('muscle recency', () => {
  it('counts days since each group was trained', () => {
    const recency = muscleRecency(
      [
        { trainingDate: '2026-11-22', muscle: 'quads' },
        { trainingDate: '2026-11-29', muscle: 'chest' },
        { trainingDate: '2026-11-25', muscle: 'chest' },
        { trainingDate: '2026-11-28', muscle: 'side_delts' },
        { trainingDate: '2026-12-09', muscle: 'abs' }, // in the future: ignored
      ],
      mon,
    );
    const by = Object.fromEntries(recency.map((r) => [r.group, r.daysAgo]));
    expect(by).toEqual({ chest: 1, back: null, shoulders: 2, arms: null, legs: 8, core: null });
  });

  it('is 0 for today', () => {
    expect(
      muscleRecency([{ trainingDate: mon, muscle: 'lats' }], mon).find((r) => r.group === 'back')
        ?.daysAgo,
    ).toBe(0);
  });
});
