import { describe, expect, it } from 'vitest';
import type { IsoDate } from './time';
import {
  type FinishedSession,
  muscleRecency,
  type PlannedDay,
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

const on = (weekday: PlannedDay['weekday'], id: string, name: string): PlannedDay => ({
  weekday,
  routine: { id, name },
});
const chest = on(1, 'chest', 'Chest · Biceps');
const back = on(2, 'back', 'Back · Triceps');
const legs = on(3, 'legs', 'Legs');
const arms = on(4, 'arms', 'Arms');
const chestBack = on(5, 'chestback', 'Chest · Back');
const fiveDay = [chest, back, legs, arms, chestBack];

const did = (day: PlannedDay | null, date: IsoDate): FinishedSession => ({
  routineId: day?.routine.id ?? null,
  trainingDate: date,
});

function week(
  today: IsoDate,
  sessions: FinishedSession[] = [],
  over: { days?: PlannedDay[]; skipped?: number[]; goal?: number } = {},
): WeekPlan {
  return planWeek({
    today,
    days: over.days ?? fiveDay,
    sessions,
    skipped: new Set(over.skipped ?? []),
    goal: over.goal ?? 5,
  });
}

/** Status of the first planned day with this routine. */
const status = (plan: WeekPlan, id: string) =>
  plan.planned.find((d) => d.routine.id === id)?.status;
const dayStates = (plan: WeekPlan) => plan.days.map((d) => d.state);
const optionIds = (plan: WeekPlan) =>
  plan.today.options.map((o) => `${o.kind}:${o.day.routine.id}`);

describe('a normal week', () => {
  it('Monday morning: today is Chest, the rest are upcoming', () => {
    const plan = week(mon);
    expect(plan.weekStart).toBe(mon);
    expect(plan.today.planned?.routine.id).toBe('chest');
    expect(plan.planned.map((d) => d.status)).toEqual([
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
    expect(plan.planned.map((d) => d.status)).toEqual([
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
    const plan = week(thu, [did(chest, mon), did(back, tue)], { skipped: [3] });
    expect(status(plan, 'legs')).toBe('skipped');
    expect(optionIds(plan)).toEqual(['early:chestback']);
    expect(dayStates(plan).slice(0, 5)).toEqual(['done', 'done', 'skipped', 'today', 'upcoming']);
  });

  it('doing a workout that was skipped still marks it done', () => {
    const plan = week(thu, [did(legs, thu)], { skipped: [3] });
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
    expect(week(thu, sessions, { days: fourDay, goal: 4 }).goalMet).toBe(true);
    expect(week(thu, sessions, { goal: 5 }).goalMet).toBe(false);
  });

  it('ignores sessions from other weeks', () => {
    const plan = week(wed, [did(chest, date(-7)), did(back, date(7))]);
    expect(plan.trainedDays).toBe(0);
    expect(status(plan, 'chest')).toBe('missed');
  });
});

describe('weekends and empty weeks', () => {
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
    const plan = week(wed, [], { days: [] });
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

describe('reusable routines (M6.5)', () => {
  const upper = (d: PlannedDay['weekday']) => on(d, 'upper', 'Upper');
  const lower = (d: PlannedDay['weekday']) => on(d, 'lower', 'Lower');
  const upperLower = [upper(1), lower(2), upper(4), lower(5)];

  it('the same routine on two days needs two workouts', () => {
    const plan = week(thu, [did(upper(1), mon)], { days: upperLower, goal: 4 });
    expect(plan.planned.map((d) => `${d.weekday}:${d.status}`)).toEqual([
      '1:done',
      '2:missed',
      '4:today',
      '5:upcoming',
    ]);
  });

  it('a workout on its own planned day fills that day, not an earlier missed one', () => {
    const plan = week(thu, [did(upper(4), thu)], { days: upperLower, goal: 4 });
    expect(plan.planned.map((d) => `${d.weekday}:${d.status}`)).toEqual([
      '1:missed',
      '2:missed',
      '4:done',
      '5:upcoming',
    ]);
  });

  it('a missed routine done on a rest day fills the missed day', () => {
    // Wednesday's Legs missed, done on Saturday.
    const plan = week(sat, [did(chest, mon), did(back, tue), did(legs, sat)]);
    const wednesday = plan.planned.find((d) => d.weekday === 3);
    expect(wednesday).toMatchObject({ status: 'done', doneOn: sat });
    expect(plan.days[2]?.state).toBe('moved');
    expect(plan.days[5]?.state).toBe('done');
  });

  it('a workout that fills no day is an extra: it counts for the goal and fills nothing', () => {
    const plan = week(wed, [did(null, wed)]);
    expect(plan.trainedDays).toBe(1);
    expect(status(plan, 'legs')).toBe('today');
    expect(plan.today.trainedToday).toBe(true);
  });

  it('done early: a later day is filled by a workout today', () => {
    const plan = week(mon, [did(chest, mon), did(legs, mon)]);
    expect(status(plan, 'legs')).toBe('done');
    expect(plan.days[2]?.state).toBe('moved');
  });

  it('plans a weekend day like any other', () => {
    const plan = week(sat, [], { days: [...fiveDay, on(6, 'mobility', 'Mobility')] });
    expect(plan.today.planned?.routine.id).toBe('mobility');
    expect(plan.days[5]?.state).toBe('today');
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
