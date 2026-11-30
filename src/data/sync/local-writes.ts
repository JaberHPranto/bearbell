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

/** One step of a batch; build with `saveOp` / `removeOp` so rows are typed per table. */
export type WriteOp =
  | { kind: 'save'; table: SyncTableName; rows: NewRow<SyncTableName>[] }
  | { kind: 'remove'; table: SyncTableName; ids: string[] };

export const saveOp = <T extends SyncTableName>(table: T, rows: NewRow<T>[]): WriteOp => ({
  kind: 'save',
  table,
  rows: rows as NewRow<SyncTableName>[],
});

export const removeOp = (table: SyncTableName, ids: string[]): WriteOp => ({
  kind: 'remove',
  table,
  ids,
});

/**
 * Applies several saves and soft deletes in one transaction, each row stamped with the same
 * `clientUpdatedAt` and queued for upload: either everything lands or nothing does. Finishing
 * a workout (session + exercises + sets) and removing a routine (routine + slots + pool) use it.
 */
export async function commitWrites(
  { db, userId, clock = systemClock }: WriteContext,
  ops: WriteOp[],
): Promise<void> {
  const live = ops.filter((op) => (op.kind === 'save' ? op.rows.length : op.ids.length) > 0);
  if (live.length === 0) return;
  const now = clock().toISOString();
  const tables = [...new Set(live.map((op) => db.syncTable(op.table)))];

  await db.transaction('rw', [...tables, db.outbox], async () => {
    for (const op of live) {
      const target = db.syncTable(op.table);
      if (op.kind === 'save') {
        const existing = await target.bulkGet(op.rows.map((r) => r.id));
        const full = op.rows.map((row, i) => {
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
          op.table,
          full.map((r) => r.id),
          now,
        );
      } else {
        // Soft delete: the row stays (with deletedAt) so the deletion syncs to the server.
        const rows = (await target.bulkGet(op.ids)).filter((r) => r !== undefined);
        await target.bulkPut(
          rows.map((r) => ({ ...r, userId, deletedAt: r.deletedAt ?? now, clientUpdatedAt: now })),
        );
        await enqueue(
          db,
          op.table,
          rows.map((r) => r.id),
          now,
        );
      }
    }
  });
}

/** Saves rows locally and queues them for upload, in one transaction. */
export function saveRows<T extends SyncTableName>(
  ctx: WriteContext,
  table: T,
  rows: NewRow<T>[],
): Promise<void> {
  return commitWrites(ctx, [saveOp(table, rows)]);
}

/** Soft delete: the row stays (with deletedAt) so the deletion syncs to the server. */
export function softDeleteRows(
  ctx: WriteContext,
  table: SyncTableName,
  ids: string[],
): Promise<void> {
  return commitWrites(ctx, [removeOp(table, ids)]);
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
