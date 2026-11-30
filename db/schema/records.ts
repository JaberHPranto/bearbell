import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { RECORD_KINDS } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';
import { exercises } from './exercises';
import { sets } from './sessions';

export { RECORD_KINDS };

export const recordKindEnum = pgEnum('record_kind', RECORD_KINDS);

/**
 * Every time a personal best was set, never edited afterwards: the current best for an
 * exercise and kind is the highest value among its live rows. Keeping the trail is what lets
 * history show PR badges and charts show how a best moved. Rows go when their set is deleted.
 */
export const personalRecords = pgTable(
  'personal_records',
  {
    ...syncColumns,
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    setId: uuid('set_id')
      .notNull()
      .references(() => sets.id, { onDelete: 'cascade' }),
    kind: recordKindEnum('kind').notNull(),
    /** kg for heaviest and e1rm; reps for most_reps_at_weight. */
    value: numeric('value', { precision: 7, scale: 2, mode: 'number' }).notNull(),
    weightKg: numeric('weight_kg', { precision: 6, scale: 2, mode: 'number' }).notNull(),
    reps: smallint('reps').notNull(),
    achievedAt: timestamp('achieved_at', { withTimezone: true, mode: 'string' }).notNull(),
    /** The first number on file for this exercise (or weight): a starting point, not a celebration. */
    isBaseline: boolean('is_baseline').notNull().default(false),
  },
  (t) => [
    index('personal_records_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('personal_records_exercise').on(t.userId, t.exerciseId),
    index('personal_records_set').on(t.setId),
    check('personal_records_value_positive', sql`${t.value} >= 0`),
    ...ownerPolicies(),
  ],
);
