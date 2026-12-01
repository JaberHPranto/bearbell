import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { ownerPolicies, syncColumns } from './columns';
import { exercises, muscleEnum } from './exercises';
import { programs } from './programs';

/**
 * A workout in the library, e.g. "Chest · Biceps · Side delts". Programs place routines on days
 * (program_days); a routine belongs to no program, so it can be reused across days and programs.
 */
export const routines = pgTable(
  'routines',
  {
    ...syncColumns,
    name: text('name').notNull(),
    position: smallint('position').notNull().default(0),
    note: text('note'),
    /** The add-on list (shrugs, abs, forearms): offered as one-tap extras in any workout. */
    isAddon: boolean('is_addon').notNull().default(false),
  },
  (t) => [
    index('routines_pull_cursor').on(t.userId, t.updatedAt, t.id),
    check('routines_name_length', sql`char_length(${t.name}) between 1 and 80`),
    ...ownerPolicies(),
  ],
);

/** A muscle slot inside a routine: "Chest × 3–4". */
export const routineSlots = pgTable(
  'routine_slots',
  {
    ...syncColumns,
    routineId: uuid('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    muscle: muscleEnum('muscle').notNull(),
    /** Optional finer label for the pool, e.g. "Upper chest". */
    label: text('label'),
    minCount: smallint('min_count').notNull().default(1),
    maxCount: smallint('max_count').notNull().default(1),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('routine_slots_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('routine_slots_routine').on(t.routineId),
    check(
      'routine_slots_count_range',
      sql`${t.minCount} between 1 and 10 and ${t.maxCount} between ${t.minCount} and 10`,
    ),
    ...ownerPolicies(),
  ],
);

/** An exercise that can fill a slot. `is_usual` picks are prefilled when a workout starts. */
export const slotPoolItems = pgTable(
  'slot_pool_items',
  {
    ...syncColumns,
    slotId: uuid('slot_id')
      .notNull()
      .references(() => routineSlots.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    isUsual: boolean('is_usual').notNull().default(false),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('slot_pool_items_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('slot_pool_items_unique_live')
      .on(t.slotId, t.exerciseId)
      .where(sql`${t.deletedAt} is null`),
    ...ownerPolicies(),
  ],
);

/**
 * A program's week: which routine is planned on which weekday. A missing day is rest. One live
 * row per program and weekday; the same routine can sit on several days and in several programs.
 */
export const programDays = pgTable(
  'program_days',
  {
    ...syncColumns,
    programId: uuid('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    /** ISO weekday 1 (Monday) to 7 (Sunday). */
    weekday: smallint('weekday').notNull(),
    routineId: uuid('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
  },
  (t) => [
    index('program_days_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('program_days_routine').on(t.routineId),
    uniqueIndex('program_days_one_per_day')
      .on(t.programId, t.weekday)
      .where(sql`${t.deletedAt} is null`),
    check('program_days_weekday_range', sql`${t.weekday} between 1 and 7`),
    ...ownerPolicies(),
  ],
);
