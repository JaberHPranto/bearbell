import { sql } from 'drizzle-orm';
import { check, date, index, jsonb, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { ownerPolicies, syncColumns } from './columns';

/**
 * The weekly recap, written once by the AI from numbers the phone worked out and kept so it is
 * never paid for twice (and reads the same on every phone). One live row per week; `week_start`
 * is that week's Monday.
 */
export const weeklyRecaps = pgTable(
  'weekly_recaps',
  {
    ...syncColumns,
    weekStart: date('week_start', { mode: 'string' }).notNull(),
    headline: text('headline').notNull(),
    highlights: jsonb('highlights').$type<string[]>().notNull(),
    tip: text('tip').notNull(),
  },
  (t) => [
    index('weekly_recaps_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('weekly_recaps_one_per_week')
      .on(t.userId, t.weekStart)
      .where(sql`${t.deletedAt} is null`),
    check('weekly_recaps_headline_length', sql`char_length(${t.headline}) between 1 and 120`),
    check('weekly_recaps_tip_length', sql`char_length(${t.tip}) between 1 and 240`),
    check('weekly_recaps_highlights_shape', sql`jsonb_typeof(${t.highlights}) = 'array'`),
    ...ownerPolicies(),
  ],
);
