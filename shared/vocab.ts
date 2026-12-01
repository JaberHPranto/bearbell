// Fixed vocabularies used by the database (Postgres enums), the domain rules and the UI.
// Plain constants with no imports, so every layer (including Deno functions) can use them.

export const MUSCLES = [
  'chest',
  'upper_back',
  'lats',
  'traps',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'smith',
  'ez_bar',
  'bodyweight',
  'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const SESSION_STATUSES = ['finished', 'discarded'] as const;
export const SET_KINDS = ['warmup', 'working'] as const;
export type SetKind = (typeof SET_KINDS)[number];
export const SET_SOURCES = ['manual', 'voice', 'text'] as const;

/**
 * Kept for existing rows. `addons` was the hidden program that held the add-on routine before
 * M6.5 (now a routine marked `is_addon`); new programs are `split` and the kind isn't shown.
 */
export const PROGRAM_KINDS = ['split', 'full_body', 'upper_lower', 'addons'] as const;
export type ProgramKind = (typeof PROGRAM_KINDS)[number];

export const WEEK_ACTIONS = ['skipped'] as const;
export type WeekAction = (typeof WEEK_ACTIONS)[number];

/**
 * heaviest: most weight in one working set. e1rm: best estimated one-rep max.
 * most_reps_at_weight: most reps at one exact weight (one record per weight).
 */
export const RECORD_KINDS = ['heaviest', 'e1rm', 'most_reps_at_weight'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** Food check-in: clean, mostly clean (one small slip), had junk, planned treat (family meal or event). */
export const FOOD_RATINGS = ['clean', 'mostly', 'junk', 'treat'] as const;
export type FoodRating = (typeof FOOD_RATINGS)[number];
export const PROTEIN_ANSWERS = ['yes', 'unsure', 'no'] as const;
export type ProteinAnswer = (typeof PROTEIN_ANSWERS)[number];

export const MEASUREMENT_KINDS = [
  'chest',
  'waist',
  'hips',
  'shoulders',
  'neck',
  'biceps',
  'forearm',
  'thigh',
  'calf',
] as const;
export type MeasurementKind = (typeof MEASUREMENT_KINDS)[number];

export const PHOTO_POSES = ['front', 'side', 'back'] as const;
export type PhotoPose = (typeof PHOTO_POSES)[number];

export const XP_SOURCES = ['workout', 'pr', 'goal_week', 'medal', 'badge', 'clean_day'] as const;
export type XpSource = (typeof XP_SOURCES)[number];

export const AWARD_KINDS = ['medal', 'badge'] as const;
export type AwardKind = (typeof AWARD_KINDS)[number];
export const MEDAL_TIERS = ['bronze', 'silver', 'gold', 'gem'] as const;
