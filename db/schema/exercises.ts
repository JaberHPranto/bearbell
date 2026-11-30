import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { ownerPolicies, syncColumns } from './columns';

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

export const muscleEnum = pgEnum('muscle', MUSCLES);
export const equipmentEnum = pgEnum('equipment', EQUIPMENT);

export const exercises = pgTable(
  'exercises',
  {
    ...syncColumns,
    name: text('name').notNull(),
    equipment: equipmentEnum('equipment').notNull(),
    primaryMuscle: muscleEnum('primary_muscle').notNull(),
    secondaryMuscles: muscleEnum('secondary_muscles').array().notNull().default(sql`'{}'`),
    isCustom: boolean('is_custom').notNull().default(false),
    isFavourite: boolean('is_favourite').notNull().default(false),
    note: text('note'),
    /** Set instead of deleting when the exercise has history: hidden from pickers, history kept. */
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'string' }),
  },
  (t) => [
    // One live exercise per name; archived or deleted rows don't block re-creating a name.
    uniqueIndex('exercises_unique_live_name')
      .on(t.userId, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} is null and ${t.archivedAt} is null`),
    index('exercises_pull_cursor').on(t.userId, t.updatedAt, t.id),
    check('exercises_name_length', sql`char_length(${t.name}) between 1 and 80`),
    ...ownerPolicies(),
  ],
);
