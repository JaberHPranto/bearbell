import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { FOOD_RATINGS, PROTEIN_ANSWERS } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';

export { FOOD_RATINGS, PROTEIN_ANSWERS };

export const foodRatingEnum = pgEnum('food_rating', FOOD_RATINGS);
export const proteinAnswerEnum = pgEnum('protein_answer', PROTEIN_ANSWERS);

/**
 * How a training day felt: a quick check-in after a workout or on a rest day. Every part is
 * optional so it can be skipped. One live row per date (the app edits it in place).
 */
export const dailyLogs = pgTable(
  'daily_logs',
  {
    ...syncColumns,
    date: date('date', { mode: 'string' }).notNull(),
    /** Overall quality of the day's training, 1 (poor) to 5 (great). */
    quality: smallint('quality'),
    /** 1 low, 2 ok, 3 high. */
    energy: smallint('energy'),
    /** 1 poor, 2 ok, 3 good. */
    sleep: smallint('sleep'),
    /** 1 none, 2 some, 3 a lot. */
    soreness: smallint('soreness'),
    note: text('note'),
  },
  (t) => [
    index('daily_logs_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('daily_logs_one_per_date').on(t.userId, t.date).where(sql`${t.deletedAt} is null`),
    check('daily_logs_quality_range', sql`${t.quality} between 1 and 5`),
    check('daily_logs_energy_range', sql`${t.energy} between 1 and 3`),
    check('daily_logs_sleep_range', sql`${t.sleep} between 1 and 3`),
    check('daily_logs_soreness_range', sql`${t.soreness} between 1 and 3`),
    check('daily_logs_note_length', sql`char_length(${t.note}) <= 500`),
    ...ownerPolicies(),
  ],
);

/** How the day's eating went (no calorie counting). One live row per date. */
export const foodLogs = pgTable(
  'food_logs',
  {
    ...syncColumns,
    date: date('date', { mode: 'string' }).notNull(),
    rating: foodRatingEnum('rating').notNull(),
    protein: proteinAnswerEnum('protein'),
    /** What slipped in and what went well, from the lists in settings. */
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    note: text('note'),
  },
  (t) => [
    index('food_logs_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('food_logs_one_per_date').on(t.userId, t.date).where(sql`${t.deletedAt} is null`),
    check('food_logs_tag_count', sql`cardinality(${t.tags}) <= 20`),
    check('food_logs_note_length', sql`char_length(${t.note}) <= 500`),
    ...ownerPolicies(),
  ],
);
