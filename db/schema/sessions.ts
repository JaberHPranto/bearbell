import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { ownerPolicies, syncColumns } from './columns';
import { exercises } from './exercises';
import { routineSlots, routines } from './routines';

const tz = { withTimezone: true, mode: 'string' } as const;

export const SESSION_STATUSES = ['finished', 'discarded'] as const;
export const SET_KINDS = ['warmup', 'working'] as const;
export const SET_SOURCES = ['manual', 'voice', 'text'] as const;

export const sessionStatusEnum = pgEnum('session_status', SESSION_STATUSES);
export const setKindEnum = pgEnum('set_kind', SET_KINDS);
export const setSourceEnum = pgEnum('set_source', SET_SOURCES);

/**
 * A finished (or discarded) workout. In-progress workouts live only in the local draft and
 * are written here, with their exercises and sets, when Pranto taps Finish.
 */
export const sessions = pgTable(
  'sessions',
  {
    ...syncColumns,
    routineId: uuid('routine_id').references(() => routines.id, { onDelete: 'set null' }),
    /** Dhaka calendar day the session started on (src/domain/time.ts). */
    trainingDate: date('training_date', { mode: 'string' }).notNull(),
    startedAt: timestamp('started_at', tz).notNull(),
    endedAt: timestamp('ended_at', tz).notNull(),
    status: sessionStatusEnum('status').notNull().default('finished'),
    note: text('note'),
  },
  (t) => [
    index('sessions_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('sessions_by_date').on(t.userId, t.trainingDate),
    check('sessions_ends_after_start', sql`${t.endedAt} >= ${t.startedAt}`),
    ...ownerPolicies(),
  ],
);

export const sessionExercises = pgTable(
  'session_exercises',
  {
    ...syncColumns,
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    /** The routine slot this exercise filled, if any. */
    slotId: uuid('slot_id').references(() => routineSlots.id, { onDelete: 'set null' }),
    /** Set when the usual exercise was swapped for another one from the pool. */
    swappedFromExerciseId: uuid('swapped_from_exercise_id').references(() => exercises.id, {
      onDelete: 'set null',
    }),
    isAddon: boolean('is_addon').notNull().default(false),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('session_exercises_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('session_exercises_session').on(t.sessionId),
    index('session_exercises_exercise').on(t.userId, t.exerciseId),
    ...ownerPolicies(),
  ],
);

export const sets = pgTable(
  'sets',
  {
    ...syncColumns,
    sessionExerciseId: uuid('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull().default(0),
    kind: setKindEnum('kind').notNull().default('working'),
    weightKg: numeric('weight_kg', { precision: 6, scale: 2, mode: 'number' }).notNull(),
    reps: smallint('reps').notNull(),
    completedAt: timestamp('completed_at', tz).notNull(),
    source: setSourceEnum('source').notNull().default('manual'),
  },
  (t) => [
    index('sets_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('sets_session_exercise').on(t.sessionExerciseId),
    check('sets_weight_range', sql`${t.weightKg} between 0 and 500`),
    check('sets_reps_range', sql`${t.reps} between 0 and 100`),
    ...ownerPolicies(),
  ],
);
