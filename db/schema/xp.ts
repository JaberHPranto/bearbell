import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { XP_SOURCES } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';

export { XP_SOURCES };

export const xpSourceEnum = pgEnum('xp_source', XP_SOURCES);

/**
 * The XP ledger: one row each time something earned XP, with the amount as it was then, so
 * changing the rules later never rewrites past levels. `refId` says what earned it (a session
 * id, a record id, a Monday, a date or an award code); one live row per source and ref keeps
 * a retried save from paying twice. Rows go when the thing that earned them is deleted.
 */
export const xpEvents = pgTable(
  'xp_events',
  {
    ...syncColumns,
    source: xpSourceEnum('source').notNull(),
    refId: text('ref_id').notNull(),
    amount: smallint('amount').notNull(),
    at: timestamp('at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (t) => [
    index('xp_events_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('xp_events_one_per_ref')
      .on(t.userId, t.source, t.refId)
      .where(sql`${t.deletedAt} is null`),
    check('xp_events_amount_positive', sql`${t.amount} > 0`),
    check('xp_events_ref_length', sql`char_length(${t.refId}) between 1 and 64`),
    ...ownerPolicies(),
  ],
);
