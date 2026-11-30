import type { GoalStreak } from '@/domain/xp';

const weeks = (n: number) => `${n} week${n === 1 ? '' : 's'}`;

/** One line about the goal-week streak; rest days never come into it. */
export function streakText({ current, best, hitThisWeek }: GoalStreak): string {
  if (current === 0) {
    return best > 0
      ? `Best streak ${weeks(best)}. Hit this week's goal to start a new one.`
      : "Hit a week's goal to start a streak.";
  }
  return hitThisWeek
    ? `${weeks(current)} in a row. This week's goal is done.`
    : `${weeks(current)} in a row. Hit this week's goal to keep it going.`;
}
