import { describe, expect, it } from 'vitest';
import {
  currentStreak,
  dueReminders,
  goalAtRisk,
  isDue,
  type ReminderInput,
  weekdaysLeft,
} from './reminders.ts';

const at = (h: number, m = 0) => h * 60 + m;
const base: ReminderInput = {
  weekday: 2,
  minutes: at(18, 30),
  windowMinutes: 15,
  settings: {
    reminderTime: '18:30:00',
    foodCheckinTime: '08:00:00',
    remindTraining: true,
    remindStreak: true,
    remindFood: true,
  },
  facts: { trainedToday: false, trainedDays: 1, goal: 5, streak: 0, yesterdayFoodAnswered: true },
};
const kinds = (input: ReminderInput) => dueReminders(input).map((r) => r.kind);

describe('timing', () => {
  it('is due only inside the window that starts at the time', () => {
    expect(
      [at(18, 29), at(18, 30), at(18, 44), at(18, 45)].map((m) => isDue('18:30', m, 15)),
    ).toEqual([false, true, true, false]);
  });
});

describe('training reminder', () => {
  it('goes out at the reminder time on a weekday', () => {
    expect(kinds(base)).toEqual(['training']);
    expect(kinds({ ...base, minutes: at(12) })).toEqual([]);
  });
  it('skips days already trained and weeks already won', () => {
    expect(kinds({ ...base, facts: { ...base.facts, trainedToday: true } })).toEqual([]);
    expect(kinds({ ...base, facts: { ...base.facts, trainedDays: 5 } })).toEqual([]);
  });
  it('stays quiet at the weekend and without a program', () => {
    expect(kinds({ ...base, weekday: 6 })).toEqual([]);
    expect(kinds({ ...base, facts: { ...base.facts, goal: null } })).toEqual([]);
  });
  it('respects the setting', () => {
    expect(kinds({ ...base, settings: { ...base.settings, remindTraining: false } })).toEqual([]);
  });
});

describe('streak alert', () => {
  const risky = { ...base, weekday: 4, facts: { ...base.facts, trainedDays: 2, streak: 3 } };
  it('replaces the plain reminder when a streak is at risk', () => {
    expect(kinds(risky)).toEqual(['streak']);
    expect(dueReminders(risky)[0]?.body).toContain('3-week streak');
  });
  it('needs a streak to protect', () => {
    expect(kinds({ ...risky, facts: { ...risky.facts, streak: 0 } })).toEqual(['training']);
  });
  it('falls back to the plain reminder when alerts are off', () => {
    expect(kinds({ ...risky, settings: { ...risky.settings, remindStreak: false } })).toEqual([
      'training',
    ]);
  });
});

describe('food reminder', () => {
  const food = { ...base, minutes: at(8), facts: { ...base.facts, yesterdayFoodAnswered: false } };
  it('asks once yesterday is unanswered, any day of the week', () => {
    expect(kinds(food)).toEqual(['food']);
    expect(kinds({ ...food, weekday: 7 })).toEqual(['food']);
  });
  it('is skipped when answered or switched off', () => {
    expect(kinds({ ...food, facts: { ...food.facts, yesterdayFoodAnswered: true } })).toEqual([]);
    expect(kinds({ ...food, settings: { ...food.settings, remindFood: false } })).toEqual([]);
  });
});

describe('week helpers', () => {
  it('counts weekdays left and risk', () => {
    expect([1, 3, 5, 6, 7].map(weekdaysLeft)).toEqual([5, 3, 1, 0, 0]);
    expect(goalAtRisk(5, 1, 3)).toBe(true);
    expect(goalAtRisk(5, 1, 2)).toBe(false);
  });
  it('reads the streak from goal weeks', () => {
    expect(currentStreak(['2026-11-16', '2026-11-09'], '2026-11-23')).toBe(2);
    expect(currentStreak(['2026-11-23', '2026-11-16'], '2026-11-23')).toBe(2);
    expect(currentStreak(['2026-11-02'], '2026-11-23')).toBe(0);
    expect(currentStreak(['2026-12-28', '2026-12-21'], '2027-01-04')).toBe(2);
  });
});
