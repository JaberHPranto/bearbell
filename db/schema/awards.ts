import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { AWARD_KINDS, MEDAL_TIERS } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';
import { sessions } from './sessions';

export { AWARD_KINDS, MEDAL_TIERS };

export const awardKindEnum = pgEnum('award_kind', AWARD_KINDS);
export const medalTierEnum = pgEnum('medal_tier', MEDAL_TIERS);

/**
 * What a finished workout added to the lifetime totals (sets, volume, time). Kept for good,
 * even after the workout itself leaves the phone, so medals for tonnes, sets and hours can be
 * judged on all-time numbers. One row per workout; it goes when the workout is deleted.
 */
export const sessionStats = pgTable(
  'session_stats',
  {
    ...syncColumns,
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    /** The Dhaka day of the workout, so weeks and gaps can be judged without the session. */
    trainingDate: date('training_date', { mode: 'string' }).notNull(),
    sets: smallint('sets').notNull(),
    volumeKg: numeric('volume_kg', { precision: 9, scale: 2, mode: 'number' }).notNull(),
    durationSec: integer('duration_sec').notNull(),
  },
  (t) => [
    index('session_stats_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('session_stats_one_per_session')
      .on(t.userId, t.sessionId)
      .where(sql`${t.deletedAt} is null`),
    check(
      'session_stats_not_negative',
      sql`${t.sets} >= 0 and ${t.volumeKg} >= 0 and ${t.durationSec} >= 0`,
    ),
    ...ownerPolicies(),
  ],
);

/**
 * Medals and badges earned, never taken back. `code` names the rung or badge (see
 * src/domain/awards.ts); `tier` is set for medals only.
 */
export const awards = pgTable(
  'awards',
  {
    ...syncColumns,
    kind: awardKindEnum('kind').notNull(),
    code: text('code').notNull(),
    tier: medalTierEnum('tier'),
    earnedAt: timestamp('earned_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (t) => [
    index('awards_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('awards_one_per_code').on(t.userId, t.code).where(sql`${t.deletedAt} is null`),
    check('awards_code_length', sql`char_length(${t.code}) between 1 and 64`),
    check('awards_tier_for_medals', sql`(${t.kind} = 'medal') = (${t.tier} is not null)`),
    ...ownerPolicies(),
  ],
);
