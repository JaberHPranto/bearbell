import { goalAtRisk as goalAtRiskOn, weekdaysLeft as weekdaysLeftFrom } from '@shared/reminders.ts';
import { type IsoDate, weekday } from './time';

/** The short phrases Kuma's stickers carry (requirements section 8). */
export const STICKERS = {
  letsGo: "Let's go!",
  rest: 'Take a rest!',
  gotThis: 'You got this!',
  nice: 'Nice!',
  almost: 'Almost there!',
} as const;
export type StickerText = (typeof STICKERS)[keyof typeof STICKERS];

export type KumaMood = {
  pose: 'celebrating' | 'tired' | 'motivated' | 'worried' | 'sad' | 'sleeping';
  sticker: StickerText | null;
};

/** Training days still ahead this week, today included: Mon–Fri only (weekends are home days). */
export const weekdaysLeft = (today: IsoDate): number => weekdaysLeftFrom(weekday(today));

/**
 * The goal is at risk when it can no longer be reached on weekdays alone: more days still
 * needed than weekdays left. It is only a nudge; a weekend session still counts. The same rule
 * decides the streak alert push (shared/reminders.ts).
 */
export const goalAtRisk = (goal: number, trainedDays: number, today: IsoDate): boolean =>
  goalAtRiskOn(goal, trainedDays, weekday(today));

export type MoodContext = {
  today: IsoDate;
  goal: number;
  trainedDays: number;
  trainedToday: boolean;
  /** A workout is planned for today and not done yet. */
  workoutPlanned: boolean;
  /** Last week's goal was missed (judged only when that week was recorded). */
  lastWeekMissed: boolean;
};

/**
 * Kuma's mood on the Today hero. Sad is deliberately narrow: it only shows at the start of a
 * week after a missed goal, and goes as soon as you train, so it never nags (rest days never
 * break a streak). Worried means this week's goal is at risk.
 */
export function heroMood(c: MoodContext): KumaMood {
  if (c.trainedDays >= c.goal) return { pose: 'celebrating', sticker: null };
  if (c.trainedToday) return { pose: 'tired', sticker: STICKERS.rest };
  if (goalAtRisk(c.goal, c.trainedDays, c.today))
    return { pose: 'worried', sticker: STICKERS.almost };
  if (c.workoutPlanned) return { pose: 'motivated', sticker: STICKERS.letsGo };
  if (c.lastWeekMissed && c.trainedDays === 0) return { pose: 'sad', sticker: null };
  return { pose: 'sleeping', sticker: null };
}
