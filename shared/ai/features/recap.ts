// Weekly recap: the phone works out the week's numbers; the model only writes the words around
// them. Every figure in the text must come from the facts, so the facts are the whole input.
import { z } from 'zod';
import { RECORD_KINDS } from '../../vocab.ts';
import { AI_MODELS } from '../models.ts';
import type { FeatureSpec } from '../pipeline.ts';

const label = z.string().trim().min(1).max(80);
const small = z.int().min(0).max(1000);

export const recapFacts = z.object({
  /** The Monday of the week being recapped. */
  weekStart: z.iso.date(),
  goal: z.int().min(1).max(7),
  /** Days with at least one workout. */
  trainedDays: z.int().min(0).max(7),
  /** Consecutive weeks the goal was hit, counting this one if it was. */
  streakWeeks: z.int().min(0).max(520),
  workouts: z
    .array(
      z.object({
        day: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
        title: label,
        sets: small,
        volumeKg: z.number().min(0).max(1_000_000),
      }),
    )
    .max(14),
  volumeKg: z.number().min(0).max(1_000_000),
  /** The week before, for comparison; null when there is none on the phone. */
  prevVolumeKg: z.number().min(0).max(1_000_000).nullable(),
  /** Personal bests set this week (first-ever numbers are not included). */
  records: z
    .array(
      z.object({
        exercise: label,
        kind: z.enum(RECORD_KINDS),
        value: z.number().min(0).max(100_000),
        weightKg: z.number().min(0).max(500),
      }),
    )
    .max(6),
  /** Working sets per muscle group, biggest first, only groups that were trained. */
  muscles: z.array(z.object({ group: label, sets: small })).max(8),
  /** How the week felt, from the quick check-ins; null when none were answered. */
  feel: z
    .object({
      /** Averages: quality 1–5, energy 1–3, sleep 1–3. */
      quality: z.number().min(1).max(5).nullable(),
      energy: z.number().min(1).max(3).nullable(),
      sleep: z.number().min(1).max(3).nullable(),
      /** Days marked very sore. */
      soreDays: z.int().min(0).max(7),
    })
    .nullable(),
  food: z.object({
    answeredDays: z.int().min(0).max(7),
    /** Clean or mostly clean days. */
    cleanDays: z.int().min(0).max(7),
    cleanGoal: z.int().min(1).max(7),
    /** The most common slips, from the person's own tag list. */
    topSlips: z.array(z.string().trim().min(1).max(30)).max(3),
    proteinYesDays: z.int().min(0).max(7),
    proteinAnsweredDays: z.int().min(0).max(7),
  }),
});
export type RecapFacts = z.infer<typeof recapFacts>;

export const recapOutput = z.object({
  headline: z.string().trim().min(1).max(80),
  highlights: z.array(z.string().trim().min(1).max(160)).min(2).max(4),
  tip: z.string().trim().min(1).max(200),
});
export type RecapOutput = z.infer<typeof recapOutput>;

const SYSTEM = `You write the weekly recap for a personal gym app, in the voice of its friendly bear mascot Kuma: warm, plain and short.
The week's facts are one JSON object in the message. Every number you mention must come from it; never invent or estimate one.

Reply with one JSON object and nothing else: {"headline": string, "highlights": [string], "tip": string}.
- headline: at most 80 characters, about how the week went (goal hit or not, a standout moment).
- highlights: 2 to 4 short sentences, each under 160 characters, drawn from the facts: workouts and volume against last week, personal bests (name the exercise), the muscle groups worked, how the week felt, the food check-ins (clean days against the goal; never shame, a junk day is just information).
- tip: one training tip for next week, at most 200 characters, based on the facts (for example a muscle group that got few sets, or spacing workouts). Training tips only.
- Never give medical, injury, supplement or diet advice. If many days were very sore, you may suggest taking it a bit easier, nothing more.
- Units are kg. If the week had no data for something, leave it out instead of mentioning that it is missing.`;

export const recapSpec: FeatureSpec<typeof recapFacts, typeof recapOutput> = {
  model: AI_MODELS.recap,
  maxOutputTokens: 600,
  timeoutMs: 30_000,
  input: recapFacts,
  output: recapOutput,
  system: SYSTEM,
  user(input) {
    return JSON.stringify(input);
  },
};
