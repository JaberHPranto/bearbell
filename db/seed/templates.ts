import { SEED_FIVE_DAY_SPLIT, type SeedSlot, type SeedWorkout } from './programs';

/*
 * Program templates offered when creating a program (Plan › Programs › New). A template places
 * routines on days; when the library already has a routine with the same name, that one is
 * reused instead of creating a copy (src/data/templates.ts). Exercise names are checked by
 * src/data/seed.test.ts.
 */

export type ProgramTemplate = {
  id: 'empty' | 'five-day' | 'upper-lower' | 'push-pull-legs' | 'full-body';
  name: string;
  description: string;
  goal: number;
  days: { weekday: number; workout: SeedWorkout }[];
};

const slot = (
  muscle: SeedSlot['muscle'],
  min: number,
  max: number,
  usual: string[],
  others: string[] = [],
  label?: string,
): SeedSlot => ({ muscle, min, max, usual, others, ...(label ? { label } : {}) });

const fiveDay = (name: string): SeedWorkout => {
  const routine = SEED_FIVE_DAY_SPLIT.routines.find((r) => r.name === name);
  if (!routine) throw new Error(`No seed routine called ${name}`);
  return { name: routine.name, slots: routine.slots };
};

const upper: SeedWorkout = {
  name: 'Upper',
  slots: [
    slot(
      'chest',
      2,
      2,
      ['Bench Press', 'Incline Dumbbell Press'],
      ['Chest Press Machine', 'Flat Dumbbell Press'],
    ),
    slot('lats', 1, 1, ['Lat Pulldown'], ['Pull-up', 'Close-Grip Lat Pulldown']),
    slot(
      'upper_back',
      1,
      1,
      ['Seated Cable Row'],
      ['Barbell Row', 'Chest-Supported Dumbbell Row', 'Machine Row'],
    ),
    slot('side_delts', 1, 1, ['Dumbbell Lateral Raise'], ['Cable Lateral Raise']),
    slot('biceps', 1, 1, ['Dumbbell Curl'], ['Barbell Curl', 'Hammer Curl']),
    slot('triceps', 1, 1, ['Triceps Pushdown'], ['Overhead Cable Extension', 'Skull Crusher']),
  ],
};

const lower: SeedWorkout = {
  name: 'Lower',
  slots: [
    slot(
      'quads',
      2,
      2,
      ['Back Squat', 'Leg Press'],
      ['Hack Squat', 'Leg Extension', 'Bulgarian Split Squat'],
    ),
    slot('hamstrings', 1, 1, ['Romanian Deadlift'], ['Lying Leg Curl', 'Seated Leg Curl']),
    slot('glutes', 1, 1, ['Hip Thrust']),
    slot('calves', 1, 1, ['Standing Calf Raise'], ['Seated Calf Raise']),
    slot('abs', 1, 1, ['Cable Crunch'], ['Hanging Leg Raise']),
  ],
};

const push: SeedWorkout = {
  name: 'Push',
  slots: [
    slot(
      'chest',
      2,
      3,
      ['Bench Press', 'Incline Dumbbell Press'],
      ['Cable Fly', 'Chest Press Machine', 'Pec Deck'],
    ),
    slot(
      'front_delts',
      1,
      1,
      ['Overhead Press'],
      ['Seated Dumbbell Shoulder Press', 'Machine Shoulder Press'],
    ),
    slot(
      'side_delts',
      1,
      1,
      ['Dumbbell Lateral Raise'],
      ['Cable Lateral Raise', 'Machine Lateral Raise'],
    ),
    slot(
      'triceps',
      1,
      2,
      ['Triceps Pushdown'],
      ['Overhead Cable Extension', 'Skull Crusher', 'Close-Grip Bench Press'],
    ),
  ],
};

const pull: SeedWorkout = {
  name: 'Pull',
  slots: [
    slot(
      'lats',
      1,
      2,
      ['Lat Pulldown'],
      ['Pull-up', 'Close-Grip Lat Pulldown', 'Straight-Arm Pulldown'],
    ),
    slot('upper_back', 1, 2, ['Seated Cable Row'], ['Barbell Row', 'T-Bar Row', 'Machine Row']),
    slot('rear_delts', 1, 1, ['Face Pull'], ['Rear Delt Fly', 'Reverse Pec Deck']),
    slot('biceps', 1, 2, ['Barbell Curl'], ['Hammer Curl', 'Incline Dumbbell Curl', 'Cable Curl']),
  ],
};

const fullBody: SeedWorkout = {
  name: 'Full body',
  slots: [
    slot('quads', 1, 1, ['Back Squat'], ['Leg Press', 'Hack Squat']),
    slot('chest', 1, 1, ['Bench Press'], ['Incline Dumbbell Press', 'Chest Press Machine']),
    slot('lats', 1, 1, ['Lat Pulldown'], ['Pull-up']),
    slot('hamstrings', 1, 1, ['Romanian Deadlift'], ['Lying Leg Curl']),
    slot('side_delts', 1, 1, ['Dumbbell Lateral Raise'], ['Cable Lateral Raise']),
    slot('abs', 1, 1, ['Cable Crunch'], ['Hanging Leg Raise']),
  ],
};

export const PROGRAM_TEMPLATES: readonly ProgramTemplate[] = [
  {
    id: 'empty',
    name: 'Empty',
    description: 'Seven rest days; place your routines yourself.',
    goal: 4,
    days: [],
  },
  {
    id: 'five-day',
    name: '5-day split',
    description: 'Your usual Monday to Friday split.',
    goal: 5,
    days: SEED_FIVE_DAY_SPLIT.routines.map((r) => ({
      weekday: r.weekday ?? 1,
      workout: fiveDay(r.name),
    })),
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    description: 'Four days: Upper Mon and Thu, Lower Tue and Fri.',
    goal: 4,
    days: [
      { weekday: 1, workout: upper },
      { weekday: 2, workout: lower },
      { weekday: 4, workout: upper },
      { weekday: 5, workout: lower },
    ],
  },
  {
    id: 'push-pull-legs',
    name: 'Push / Pull / Legs',
    description: 'Three days: Push Mon, Pull Wed, Legs Fri.',
    goal: 3,
    days: [
      { weekday: 1, workout: push },
      { weekday: 3, workout: pull },
      { weekday: 5, workout: fiveDay('Legs') },
    ],
  },
  {
    id: 'full-body',
    name: 'Full body',
    description: 'Three days: Mon, Wed, Fri.',
    goal: 3,
    days: [
      { weekday: 1, workout: fullBody },
      { weekday: 3, workout: fullBody },
      { weekday: 5, workout: fullBody },
    ],
  },
];
