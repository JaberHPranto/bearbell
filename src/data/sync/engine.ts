import { addDays, type IsoDate, trainingDate } from '@/domain/time';
import type { BearbellDb, OutboxEntry, StoredRow } from '../db';
import { type Clock, systemClock } from './local-writes';
import type { Cursor, Remote } from './remote';
import { type AnyRow, SYNC_TABLES, type SyncTableName, toLocalRow } from './tables';

export type SyncStatus =
  | { state: 'idle'; lastSyncedAt: string | null; pending: number }
  | { state: 'syncing'; pending: number }
  | { state: 'error'; message: string; pending: number; lastSyncedAt: string | null };

export type SyncOptions = {
  /** Sessions older than this many weeks are dropped from the phone once synced. */
  windowWeeks?: number;
  pageSize?: number;
  clock?: Clock;
  onInvalidRow?: (table: SyncTableName, error: string) => void;
};

const PARENT_FIRST = SYNC_TABLES;

/**
 * Keeps the phone's database and Supabase in step.
 *
 * push: send queued rows parent-first; an outbox entry is removed only after the server
 *       accepted it, and only if the row wasn't edited again meanwhile.
 * pull: fetch rows changed since the per-table cursor; a row with local changes still
 *       queued, or with a newer local edit, is left alone (last-write-wins by phone time).
 * evict: drop sessions outside the window once nothing about them is waiting to upload.
 */
export class SyncEngine {
  private running: Promise<void> | null = null;
  private status: SyncStatus = { state: 'idle', lastSyncedAt: null, pending: 0 };
  private readonly listeners = new Set<(status: SyncStatus) => void>();
  private readonly windowWeeks: number;
  private readonly pageSize: number;
  private readonly clock: Clock;
  private readonly onInvalidRow: (table: SyncTableName, error: string) => void;

  private readonly db: BearbellDb;
  private readonly remote: Remote;

  constructor(db: BearbellDb, remote: Remote, options: SyncOptions = {}) {
    this.db = db;
    this.remote = remote;
    this.windowWeeks = options.windowWeeks ?? 12;
    this.pageSize = options.pageSize ?? 500;
    this.clock = options.clock ?? systemClock;
    this.onInvalidRow =
      options.onInvalidRow ??
      ((table, error) => console.warn(`[sync] skipped invalid ${table} row: ${error}`));
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  subscribe(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Push, then pull, then evict. Concurrent calls share one run. */
  sync(): Promise<void> {
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<void> {
    this.setStatus({ state: 'syncing', pending: await this.db.outbox.count() });
    try {
      await this.push();
      await this.pull();
      await this.evict();
      this.setStatus({
        state: 'idle',
        lastSyncedAt: this.clock().toISOString(),
        pending: await this.db.outbox.count(),
      });
    } catch (error) {
      this.setStatus({
        state: 'error',
        message: error instanceof Error ? error.message : String(error),
        pending: await this.db.outbox.count(),
        lastSyncedAt: this.lastSyncedAt(),
      });
      throw error;
    }
  }

  async push(): Promise<void> {
    // Rows can be re-queued while we upload (edits mid-push); keep going until the outbox is
    // empty, with a bound so a row edited faster than we can upload can't loop forever.
    for (let round = 0; round < 5 && (await this.db.outbox.count()) > 0; round++) {
      // Table by table, parent-first: a page of children never goes up before its parents,
      // whatever order things were queued in.
      for (const table of PARENT_FIRST) {
        for (;;) {
          const entries = await this.db.outbox
            .where('table')
            .equals(table)
            .limit(this.pageSize)
            .toArray();
          if (entries.length === 0) break;

          const rows = await this.db.syncTable(table).bulkGet(entries.map((e) => e.rowId));
          const present = rows.filter((r): r is NonNullable<typeof r> => r !== undefined);
          if (present.length > 0) await this.remote.upsert(table, present);

          // Remove exactly these entries. If a row was edited during the upload, its entry was
          // replaced by a new one (new seq) that stays queued for the next round.
          await this.db.outbox.bulkDelete(entries.map((e) => e.seq as number));
        }
      }
    }
  }

  async pull(): Promise<void> {
    for (const table of PARENT_FIRST) {
      let cursor = await this.getCursor(table);
      for (;;) {
        const page = await this.remote.changesSince(table, cursor, this.pageSize);
        if (page.length === 0) break;

        const rows: AnyRow[] = [];
        for (const raw of page) {
          const parsed = toLocalRow(table, raw);
          if ('error' in parsed) this.onInvalidRow(table, parsed.error);
          else rows.push(parsed.row);
        }
        await this.apply(table, rows);

        const last = page[page.length - 1] as { updated_at: string; id: string };
        cursor = { updatedAt: last.updated_at, id: last.id };
        await this.db.meta.put({ key: cursorKey(table), value: cursor });
        if (page.length < this.pageSize) break;
      }
    }
  }

  private async apply(table: SyncTableName, incoming: AnyRow[]): Promise<void> {
    if (incoming.length === 0) return;
    const target = this.db.syncTable(table);
    await this.db.transaction('rw', [target, this.db.outbox], async () => {
      const ids = incoming.map((r) => r.id);
      const queued: OutboxEntry[] = await this.db.outbox
        .where('[table+rowId]')
        .anyOf(ids.map((id) => [table, id]))
        .toArray();
      const pendingIds = new Set(queued.map((e) => e.rowId));
      const local = await target.bulkGet(ids);

      const toWrite = incoming.filter((row, i) => {
        if (pendingIds.has(row.id)) return false; // our queued change wins until it's pushed
        const mine = local[i];
        return !mine || mine.clientUpdatedAt <= row.clientUpdatedAt;
      });
      await target.bulkPut(toWrite as StoredRow[]);
    });
  }

  /** Drop finished sessions older than the window (and their exercises and sets). */
  async evict(): Promise<void> {
    const cutoff: IsoDate = addDays(trainingDate(this.clock()), -7 * this.windowWeeks);
    const { sessions, sessionExercises, sets, outbox } = this.db;

    await this.db.transaction('rw', [sessions, sessionExercises, sets, outbox], async () => {
      const old = await sessions.where('trainingDate').below(cutoff).toArray();
      if (old.length === 0) return;

      const queued = new Set((await outbox.toArray()).map((e) => `${e.table}:${e.rowId}`));
      for (const session of old) {
        const exercises = await sessionExercises.where('sessionId').equals(session.id).toArray();
        const setRows = await sets
          .where('sessionExerciseId')
          .anyOf(exercises.map((e) => e.id))
          .toArray();
        const unsynced =
          queued.has(`sessions:${session.id}`) ||
          exercises.some((e) => queued.has(`sessionExercises:${e.id}`)) ||
          setRows.some((s) => queued.has(`sets:${s.id}`));
        if (unsynced) continue;

        await sets.bulkDelete(setRows.map((s) => s.id));
        await sessionExercises.bulkDelete(exercises.map((e) => e.id));
        await sessions.delete(session.id);
      }
    });
  }

  private async getCursor(table: SyncTableName): Promise<Cursor | null> {
    const entry = await this.db.meta.get(cursorKey(table));
    return (entry?.value as Cursor | undefined) ?? null;
  }

  private lastSyncedAt(): string | null {
    return 'lastSyncedAt' in this.status ? this.status.lastSyncedAt : null;
  }

  private setStatus(status: SyncStatus): void {
    this.status = status;
    for (const listener of this.listeners) listener(status);
  }
}

const cursorKey = (table: SyncTableName) => `cursor:${table}`;
