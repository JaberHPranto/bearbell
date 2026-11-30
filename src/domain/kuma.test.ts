import { describe, expect, it } from 'vitest';
import { goalAtRisk, heroMood, type MoodContext, weekdaysLeft } from './kuma';
import type { IsoDate } from './time';

const d = (s: string) => s as IsoDate;
const base: MoodContext = {
  today: d('2026-11-24'), // Tuesday
  goal: 5,
  trainedDays: 1,
  trainedToday: false,
  workoutPlanned: true,
  lastWeekMissed: false,
};

describe('weekdaysLeft', () => {
  it('counts Mon–Fri from today, none at the weekend', () => {
    expect(
      ['2026-11-23', '2026-11-24', '2026-11-27', '2026-11-28', '2026-11-29'].map((x) =>
        weekdaysLeft(d(x)),
      ),
    ).toEqual([5, 4, 1, 0, 0]);
  });
});

describe('goalAtRisk', () => {
  it('is at risk once weekdays alone cannot reach the goal', () => {
    expect(goalAtRisk(5, 1, d('2026-11-24'))).toBe(false); // needs 4, 4 weekdays left
    expect(goalAtRisk(5, 1, d('2026-11-25'))).toBe(true); // needs 4, 3 left
    expect(goalAtRisk(5, 5, d('2026-11-28'))).toBe(false);
    expect(goalAtRisk(3, 2, d('2026-11-27'))).toBe(false); // needs 1, Friday left
  });
});

describe('heroMood', () => {
  it('celebrates a met goal first', () => {
    expect(heroMood({ ...base, trainedDays: 5, trainedToday: true }).pose).toBe('celebrating');
  });
  it('rests after training today', () => {
    expect(heroMood({ ...base, trainedToday: true })).toEqual({
      pose: 'tired',
      sticker: 'Take a rest!',
    });
  });
  it('worries when the goal is at risk, even on a planned day', () => {
    expect(heroMood({ ...base, today: d('2026-11-26'), trainedDays: 1 })).toEqual({
      pose: 'worried',
      sticker: 'Almost there!',
    });
  });
  it('is motivated on a planned day on track', () => {
    expect(heroMood(base)).toEqual({ pose: 'motivated', sticker: "Let's go!" });
  });
  it('is sad only at the start of a week after a missed goal', () => {
    const rest = {
      ...base,
      workoutPlanned: false,
      trainedDays: 0,
      lastWeekMissed: true,
      today: d('2026-11-23'),
      goal: 3,
    };
    expect(heroMood(rest).pose).toBe('sad');
    expect(heroMood({ ...rest, trainedDays: 1 }).pose).not.toBe('sad');
  });
  it('sleeps on rest days otherwise', () => {
    expect(
      heroMood({ ...base, workoutPlanned: false, today: d('2026-11-25'), trainedDays: 1, goal: 3 })
        .pose,
    ).toBe('sleeping');
  });
});
