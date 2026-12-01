import type { Muscle } from '../../shared/vocab.ts';

/*
 * Starting plan, built from the usual week in docs/requirements.md. It is a starting point:
 * every routine, slot and pool can be edited in Plan. Exercises are named here and resolved
 * to ids when seeding (db/seed/exercises.ts); src/data/seed.test.ts checks every name exists
 * and sits under the right muscle.
 */

export type SeedSlot = {
  muscle: Muscle;
  label?: string;
  min: number;
  max: number;
  /** Prefilled when a workout starts. */
  usual: string[];
  /** The rest of the pool, available to swap in. */
  others: string[];
};

export type SeedRoutine = { name: string; weekday: number | null; slots: SeedSlot[] };

/** A routine without a day; templates place it (db/seed/templates.ts). */
export type SeedWorkout = Omit<SeedRoutine, 'weekday'>;

export const SEED_FIVE_DAY_SPLIT: { name: string; routines: SeedRoutine[] } = {
  name: '5-day split',
  routines: [
    {
      name: 'Chest · Biceps · Side delts',
      weekday: 1,
      slots: [
        {
          muscle: 'chest',
          min: 3,
          max: 4,
          usual: ['Bench Press', 'Incline Dumbbell Press', 'Cable Fly'],
          others: [
            'Incline Barbell Press',
            'Smith Incline Press',
            'Incline Chest Press Machine',
            'Chest Press Machine',
            'Flat Dumbbell Press',
            'Pec Deck',
            'Dips',
          ],
        },
        {
          muscle: 'side_delts',
          min: 1,
          max: 1,
          usual: ['Dumbbell Lateral Raise'],
          others: ['Cable Lateral Raise', 'Machine Lateral Raise'],
        },
        {
          muscle: 'biceps',
          min: 1,
          max: 2,
          usual: ['Incline Dumbbell Curl'],
          others: ['Barbell Curl', 'EZ-bar Curl', 'Hammer Curl', 'Preacher Curl', 'Cable Curl'],
        },
      ],
    },
    {
      name: 'Back · Triceps · Rear delts',
      weekday: 2,
      slots: [
        {
          muscle: 'lats',
          min: 2,
          max: 3,
          usual: ['Lat Pulldown', 'Pull-up'],
          others: ['Close-Grip Lat Pulldown', 'Straight-Arm Pulldown', 'One-Arm Dumbbell Row'],
        },
        {
          muscle: 'upper_back',
          min: 2,
          max: 3,
          usual: ['Barbell Row', 'Seated Cable Row'],
          others: ['Chest-Supported Dumbbell Row', 'T-Bar Row', 'Machine Row'],
        },
        {
          muscle: 'triceps',
          min: 1,
          max: 2,
          usual: ['Triceps Pushdown'],
          others: ['Overhead Cable Extension', 'Skull Crusher', 'Dumbbell Overhead Extension'],
        },
        {
          muscle: 'rear_delts',
          min: 1,
          max: 1,
          usual: ['Rear Delt Fly'],
          others: ['Reverse Pec Deck', 'Face Pull'],
        },
      ],
    },
    {
      name: 'Legs',
      weekday: 3,
      slots: [
        {
          muscle: 'quads',
          min: 2,
          max: 3,
          usual: ['Back Squat', 'Leg Press'],
          others: ['Hack Squat', 'Bulgarian Split Squat', 'Leg Extension'],
        },
        {
          muscle: 'hamstrings',
          min: 1,
          max: 2,
          usual: ['Romanian Deadlift'],
          others: ['Lying Leg Curl', 'Seated Leg Curl'],
        },
        { muscle: 'glutes', min: 1, max: 1, usual: ['Hip Thrust'], others: [] },
        {
          muscle: 'calves',
          min: 1,
          max: 1,
          usual: ['Standing Calf Raise'],
          others: ['Seated Calf Raise'],
        },
      ],
    },
    {
      name: 'Arms',
      weekday: 4,
      slots: [
        {
          muscle: 'biceps',
          min: 2,
          max: 3,
          usual: ['Barbell Curl', 'Hammer Curl'],
          others: [
            'Incline Dumbbell Curl',
            'Preacher Curl',
            'Cable Curl',
            'EZ-bar Curl',
            'Dumbbell Curl',
          ],
        },
        {
          muscle: 'triceps',
          min: 2,
          max: 3,
          usual: ['Triceps Pushdown', 'Skull Crusher'],
          others: ['Overhead Cable Extension', 'Dumbbell Overhead Extension'],
        },
      ],
    },
    {
      name: 'Chest · Back',
      weekday: 5,
      slots: [
        {
          muscle: 'chest',
          min: 2,
          max: 3,
          usual: ['Incline Dumbbell Press', 'Chest Press Machine'],
          others: [
            'Bench Press',
            'Incline Barbell Press',
            'Smith Incline Press',
            'Pec Deck',
            'Cable Fly',
          ],
        },
        {
          muscle: 'lats',
          min: 1,
          max: 2,
          usual: ['Lat Pulldown'],
          others: ['Pull-up', 'Close-Grip Lat Pulldown'],
        },
        {
          muscle: 'upper_back',
          min: 1,
          max: 2,
          usual: ['Seated Cable Row'],
          others: ['Barbell Row', 'Chest-Supported Dumbbell Row', 'T-Bar Row', 'Machine Row'],
        },
      ],
    },
  ],
};

/** One-tap add-ons at the end of any workout: the routine marked `is_addon`, never planned on a day. */
export const SEED_ADDONS: SeedRoutine = {
  name: 'Add-ons',
  weekday: null,
  slots: [
    {
      muscle: 'traps',
      label: 'Shrugs',
      min: 1,
      max: 1,
      usual: ['Dumbbell Shrug'],
      others: ['Barbell Shrug'],
    },
    {
      muscle: 'abs',
      min: 1,
      max: 1,
      usual: ['Cable Crunch'],
      others: ['Hanging Leg Raise'],
    },
    {
      muscle: 'forearms',
      min: 1,
      max: 1,
      usual: ['Wrist Curl'],
      others: ['Reverse Wrist Curl'],
    },
  ],
};
