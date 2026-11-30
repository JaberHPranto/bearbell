import { sql } from 'drizzle-orm';
import { date, index, pgPolicy, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid, authUsers } from 'drizzle-orm/supabase';
import { REMINDER_KINDS } from '../../shared/reminders.ts';

export { REMINDER_KINDS };

/**
 * One row per browser that agreed to notifications. Not synced: the phone writes it directly
 * when you switch reminders on, and the scheduled `push` function reads it with the service
 * role. A row goes when you switch reminders off or the push service says the endpoint is gone.
 */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .default(sql`auth.uid()`)
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique('push_subscriptions_endpoint_key').on(t.endpoint),
    index('push_subscriptions_by_user').on(t.userId),
    pgPolicy('owner can read', {
      for: 'select',
      to: authenticatedRole,
      using: sql`${authUid} = user_id`,
    }),
    pgPolicy('owner can insert', {
      for: 'insert',
      to: authenticatedRole,
      withCheck: sql`${authUid} = user_id`,
    }),
    pgPolicy('owner can update', {
      for: 'update',
      to: authenticatedRole,
      using: sql`${authUid} = user_id`,
      withCheck: sql`${authUid} = user_id`,
    }),
    pgPolicy('owner can delete', {
      for: 'delete',
      to: authenticatedRole,
      using: sql`${authUid} = user_id`,
    }),
  ],
);

/**
 * What was sent and when, so a re-run of the scheduler can't send the same reminder twice in
 * a day. Only the service role touches it: row level security is on and no policy lets anyone
 * else in.
 */
export const pushLog = pgTable(
  'push_log',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    day: date('day', { mode: 'string' }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (t) => [unique('push_log_one_per_day').on(t.userId, t.kind, t.day)],
).enableRLS();
