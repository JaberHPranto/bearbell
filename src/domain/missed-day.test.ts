import { describe, expect, it } from 'vitest';
import { missedDayLine, missedDayPick } from './missed-day';
import { isoDate } from './time';
import { type FinishedSession, type PlannedDay, planWeek } from './week';

// The week from the planner's own docs: Chest, Back, Legs, Arms, Chest·Back on Mon–Fri.
const days: PlannedDay[] = [
  { weekday: 1, routine: { id: 'chest', name: 'Chest' } },
  { weekday: 2, routine: { id: 'back', name: 'Back' } },
  { weekday: 3, routine: { id: 'legs', name: 'Legs' } },
  { weekday: 4, routine: { id: 'arms', name: 'Arms' } },
  { weekday: 5, routine: { id: 'chestback', name: 'Chest · Back' } },
];
const mon = isoDate('2026-11-30');
const tue = isoDate('2026-12-01');
const thu = isoDate('2026-12-03');
const did = (routineId: string, trainingDate: string): FinishedSession => ({
  routineId,
  trainingDate,
});

const plan = (today: typeof thu, sessions: FinishedSession[], skipped: number[] = []) =>
  planWeek({ today, days, sessions, skipped: new Set(skipped), goal: 5 });

describe('missedDayPick', () => {
  const missedWednesday = [did('chest', mon), did('back', tue)];

  it('suggests the missed Legs on Thursday when it has waited longest', () => {
    const pick = missedDayPick(
      plan(thu, missedWednesday),
      new Map([
        ['legs', isoDate('2026-11-25')],
        ['arms', isoDate('2026-11-27')],
      ]),
      thu,
    );
    expect(pick).toEqual({
      routineId: 'legs',
      weekday: 3,
      name: 'Legs',
      daysAgo: 8,
      plannedName: 'Arms',
    });
    expect(pick && missedDayLine(pick)).toBe("Legs was 8 days ago, I'd do it instead of Arms.");
  });
  it('says nothing when today’s own workout has waited longer than the missed one', () => {
    const pick = missedDayPick(
      plan(thu, missedWednesday),
      new Map([
        ['legs', isoDate('2026-11-30')],
        ['arms', isoDate('2026-11-10')],
      ]),
      thu,
    );
    expect(pick).toBeNull();
  });
  it('treats a workout with no history as the longest wait', () => {
    const pick = missedDayPick(
      plan(thu, missedWednesday),
      new Map([['arms', isoDate('2026-11-10')]]),
      thu,
    );
    expect(pick).toMatchObject({ routineId: 'legs', daysAgo: null });
    expect(pick && missedDayLine(pick)).toBe(
      "Legs was missed this week, I'd do it instead of Arms.",
    );
  });
  it('says nothing when nothing was missed', () => {
    expect(missedDayPick(plan(tue, [did('chest', mon)]), new Map(), tue)).toBeNull();
  });
  it('says nothing once the missed one is skipped', () => {
    expect(missedDayPick(plan(thu, missedWednesday, [3]), new Map(), thu)).toBeNull();
  });
  it('says nothing after training today', () => {
    expect(
      missedDayPick(plan(thu, [...missedWednesday, did('arms', thu)]), new Map(), thu),
    ).toBeNull();
  });
  it('has nothing to replace on a day with no workout planned', () => {
    const sat = isoDate('2026-12-05');
    const pick = missedDayPick(
      plan(sat, [did('chest', mon), did('back', tue), did('arms', thu)]),
      new Map(),
      sat,
    );
    expect(pick).toMatchObject({ plannedName: null });
    expect(pick && missedDayLine(pick)).toBe("Legs was missed this week, I'd do it today.");
  });
  it('picks the longest wait among several missed workouts', () => {
    const fri = isoDate('2026-12-04');
    const pick = missedDayPick(
      plan(fri, [did('chest', mon)]),
      new Map([
        ['back', isoDate('2026-11-20')],
        ['legs', isoDate('2026-11-12')],
        ['arms', isoDate('2026-11-24')],
        ['chestback', isoDate('2026-11-27')],
      ]),
      fri,
    );
    expect(pick?.routineId).toBe('legs');
  });
});
