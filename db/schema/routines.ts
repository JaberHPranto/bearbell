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

/** A workout template in a program, e.g. "Chest · Biceps · Side delts" on Mondays. */
export const routines = pgTable(
  'routines',
  {
    ...syncColumns,
    programId: uuid('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** ISO weekday 1–7 the routine is planned for; null = not tied to a day. */
    weekday: smallint('weekday'),
    position: smallint('position').notNull().default(0),
    note: text('note'),
  },
  (t) => [
    index('routines_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('routines_program').on(t.programId),
    check('routines_name_length', sql`char_length(${t.name}) between 1 and 80`),
    check('routines_weekday_range', sql`${t.weekday} is null or ${t.weekday} between 1 and 7`),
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
