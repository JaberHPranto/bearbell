import type { BearbellDb, StoredRow } from '../db';
import type { RowOf, SyncTableName } from './tables';

export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

/** A row as features build it: sync bookkeeping is filled in here. */
export type NewRow<T extends SyncTableName> = Omit<
  RowOf<T>,
  'userId' | 'createdAt' | 'clientUpdatedAt' | 'updatedAt' | 'deletedAt'
> &
  Partial<Pick<RowOf<T>, 'createdAt' | 'deletedAt'>>;

type WriteContext = { db: BearbellDb; userId: string; clock?: Clock };

/**
 * Saves rows locally and queues them for upload, in one transaction: either both happen or
 * neither does. `clientUpdatedAt` is stamped from the phone's clock and decides conflicts.
 */
export async function saveRows<T extends SyncTableName>(
  { db, userId, clock = systemClock }: WriteContext,
  table: T,
  rows: NewRow<T>[],
): Promise<void> {
  if (rows.length === 0) return;
  const now = clock().toISOString();
  const target = db.syncTable(table);

  await db.transaction('rw', [target, db.outbox], async () => {
    const existing = await target.bulkGet(rows.map((r) => r.id));
    const full = rows.map((row, i) => {
      const prev = existing[i];
      return {
        ...row,
        userId,
        createdAt: prev?.createdAt ?? row.createdAt ?? now,
        // The server owns updatedAt; locally it just mirrors the last known value.
        updatedAt: prev?.updatedAt ?? now,
        deletedAt: row.deletedAt ?? null,
        clientUpdatedAt: now,
      } as StoredRow;
    });
    await target.bulkPut(full);
    await enqueue(
      db,
      table,
      full.map((r) => r.id),
      now,
    );
  });
}

/** Soft delete: the row stays (with deletedAt) so the deletion syncs to the server. */
export async function softDeleteRows(
  { db, userId, clock = systemClock }: WriteContext,
  table: SyncTableName,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;
  const now = clock().toISOString();
  const target = db.syncTable(table);
  await db.transaction('rw', [target, db.outbox], async () => {
    const rows = (await target.bulkGet(ids)).filter((r) => r !== undefined);
    await target.bulkPut(
      rows.map((r) => ({ ...r, userId, deletedAt: r.deletedAt ?? now, clientUpdatedAt: now })),
    );
    await enqueue(
      db,
      table,
      rows.map((r) => r.id),
      now,
    );
  });
}

/**
 * One outbox entry per row: an older entry for the same row is replaced, so a row edited ten
 * times offline uploads once, with its latest values.
 */
async function enqueue(db: BearbellDb, table: SyncTableName, rowIds: string[], queuedAt: string) {
  const keys = rowIds.map((rowId) => [table, rowId] as [string, string]);
  const stale = await db.outbox.where('[table+rowId]').anyOf(keys).primaryKeys();
  await db.outbox.bulkDelete(stale);
  await db.outbox.bulkAdd(rowIds.map((rowId) => ({ table, rowId, queuedAt })));
}
