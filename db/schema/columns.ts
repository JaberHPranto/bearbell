import { sql } from 'drizzle-orm';
import { pgPolicy, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid, authUsers } from 'drizzle-orm/supabase';

const tz = { withTimezone: true, mode: 'string' } as const;

/**
 * Columns every synced table has.
 *
 * - `id` is a UUIDv7 created on the phone; the default only covers rows made on the server.
 * - `client_updated_at` is the phone's clock and decides last-write-wins (see private.sync_touch).
 * - `updated_at` is set by the server and only drives the pull cursor.
 * - `deleted_at` is a soft delete; tombstones are purged after 90 days.
 */
export const syncColumns = {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .default(sql`auth.uid()`)
    .references(() => authUsers.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', tz).notNull().defaultNow(),
  clientUpdatedAt: timestamp('client_updated_at', tz).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', tz).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', tz),
};

/**
 * Owner-only access. There is deliberately no DELETE policy: rows are soft-deleted.
 */
export const ownerPolicies = () => [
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
];
