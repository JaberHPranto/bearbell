import { sql } from 'drizzle-orm';
import { check, date, index, pgEnum, pgTable, smallint, uuid } from 'drizzle-orm/pg-core';
import { WEEK_ACTIONS } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';
import { programs } from './programs';
import { routines } from './routines';

export { WEEK_ACTIONS };

export const weekActionEnum = pgEnum('week_action', WEEK_ACTIONS);

/**
 * Which program, and which goal, applied to a week, so a goal week is judged against what was
 * active then, even after switching or editing the program later. Latest change wins if there are two rows for one week.
 */
export const programWeeks = pgTable(
  'program_weeks',
  {
    ...syncColumns,
    /** The Monday of the week. */
    weekStart: date('week_start', { mode: 'string' }).notNull(),
    /** Null once the program has been deleted for good; the goal below is what matters then. */
    programId: uuid('program_id').references(() => programs.id, { onDelete: 'set null' }),
    /** The weekly goal as it was that week; later edits to the program don't rewrite history. */
    goal: smallint('goal').notNull(),
  },
  (t) => [
    index('program_weeks_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('program_weeks_by_week').on(t.userId, t.weekStart),
    check('program_weeks_is_monday', sql`extract(isodow from ${t.weekStart}) = 1`),
    check('program_weeks_goal_range', sql`${t.goal} between 1 and 7`),
    ...ownerPolicies(),
  ],
);

/** Something done to a routine for one week, e.g. skipping a missed workout. Weeks expire. */
export const weekActions = pgTable(
  'week_actions',
  {
    ...syncColumns,
    weekStart: date('week_start', { mode: 'string' }).notNull(),
    routineId: uuid('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    action: weekActionEnum('action').notNull().default('skipped'),
  },
  (t) => [
    index('week_actions_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('week_actions_by_week').on(t.userId, t.weekStart),
    check('week_actions_is_monday', sql`extract(isodow from ${t.weekStart}) = 1`),
    ...ownerPolicies(),
  ],
);
