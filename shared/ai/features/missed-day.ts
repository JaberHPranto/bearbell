// Missed-day helper: the phone's rules pick which workout to suggest; the model only words
// the one short line shown on Today. If it fails, the phone shows its own sentence.
import { z } from 'zod';
import { AI_MODELS } from '../models.ts';
import type { FeatureSpec } from '../pipeline.ts';

const name = z.string().trim().min(1).max(80);

export const missedDayInput = z.object({
  /** The workout the rules picked. */
  routine: name,
  /** Days since it was last done; null when there's no record on the phone. */
  daysAgo: z.int().min(0).max(400).nullable(),
  /** Today's planned workout the pick would replace, if any. */
  plannedToday: name.nullable(),
  /** Workouts still needed to hit this week's goal, and weekdays left to do them. */
  goalLeft: z.int().min(0).max(7),
  weekdaysLeft: z.int().min(0).max(7),
});
export type MissedDayInput = z.infer<typeof missedDayInput>;

export const missedDayOutput = z.object({ line: z.string().trim().min(1).max(140) });
export type MissedDayOutput = z.infer<typeof missedDayOutput>;

const SYSTEM = `You write one short, friendly line for a gym app's home screen, spoken by its bear mascot Kuma.
A rule already chose which workout to suggest; you only word it. The facts are in the message as JSON.

Reply with one JSON object and nothing else: {"line": string}.
- One sentence, 140 characters at most, plain words, no emoji.
- Name the suggested workout exactly as given and say how long it has been, if known.
- It is a suggestion; the person decides. Do not scold, count calories, or give medical or injury advice.
- Use only the facts given. Do not invent days, numbers or workouts.`;

export const missedDaySpec: FeatureSpec<typeof missedDayInput, typeof missedDayOutput> = {
  model: AI_MODELS.missed_day,
  maxOutputTokens: 80,
  timeoutMs: 8000,
  input: missedDayInput,
  output: missedDayOutput,
  system: SYSTEM,
  user(input) {
    return JSON.stringify(input);
  },
};
