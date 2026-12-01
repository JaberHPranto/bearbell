import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { PROGRAM_KINDS } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';
import { exercises } from './exercises';

export { PROGRAM_KINDS };

export const programKindEnum = pgEnum('program_kind', PROGRAM_KINDS);

/** A training plan: its week is the routines placed on days (program_days). One is active at a time. */
export const programs = pgTable(
  'programs',
  {
    ...syncColumns,
    name: text('name').notNull(),
    kind: programKindEnum('kind').notNull().default('split'),
    /** The weekly goal: workouts per week. 0 only for the hidden add-ons program. */
    daysPerWeek: smallint('days_per_week').notNull().default(5),
    /**
     * Switching writes the old and new program together. If two phones ever disagree, the app
     * takes the most recently changed active one (src/domain/programs.ts), so no unique index.
     */
    isActive: boolean('is_active').notNull().default(false),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('programs_pull_cursor').on(t.userId, t.updatedAt, t.id),
    check('programs_name_length', sql`char_length(${t.name}) between 1 and 80`),
    check(
      'programs_days_range',
      sql`(${t.kind} = 'addons' and ${t.daysPerWeek} = 0) or (${t.kind} <> 'addons' and ${t.daysPerWeek} between 1 and 7)`,
    ),
    ...ownerPolicies(),
  ],
);

/** One machine setup note per exercise: label/value pairs such as "Bench angle" → "15°". */
export const exerciseSetups = pgTable(
  'exercise_setups',
  {
    ...syncColumns,
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    items: jsonb('items')
      .$type<{ label: string; value: string }[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
  },
  (t) => [
    index('exercise_setups_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('exercise_setups_exercise').on(t.userId, t.exerciseId),
    check('exercise_setups_items_is_array', sql`jsonb_typeof(${t.items}) = 'array'`),
    ...ownerPolicies(),
  ],
);
