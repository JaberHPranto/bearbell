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
 * `addons` is a hidden program that only holds the add-on routine (shrugs, abs, forearms);
 * it is never active or scheduled.
 */
export const PROGRAM_KINDS = ['split', 'full_body', 'upper_lower', 'addons'] as const;
export type ProgramKind = (typeof PROGRAM_KINDS)[number];

export const WEEK_ACTIONS = ['skipped'] as const;
export type WeekAction = (typeof WEEK_ACTIONS)[number];
