import { ensureUserBasics } from './bootstrap';
import { BearbellDb } from './db';
import { supabase } from './supabase';
import { SyncEngine } from './sync/engine';
import {
  commitWrites,
  type NewRow,
  saveRows,
  softDeleteRows,
  type WriteOp,
} from './sync/local-writes';
import { SupabaseRemote } from './sync/remote';
import type { SyncTableName } from './sync/tables';

const DB_NAME = 'bearbell';
const SYNC_INTERVAL_MS = 60_000;
const WRITE_DEBOUNCE_MS = 1_500;

/**
 * Everything the signed-in user's data needs: the local database, the sync engine and the
 * write helpers. Features get it from <StoreProvider>; nothing else creates a BearbellDb.
 */
export type UserStore = {
  userId: string;
  db: BearbellDb;
  sync: SyncEngine;
  save<T extends SyncTableName>(table: T, rows: NewRow<T>[]): Promise<void>;
  remove(table: SyncTableName, ids: string[]): Promise<void>;
  /** Several saves/removes across tables, all or nothing (see commitWrites). */
  commit(ops: WriteOp[]): Promise<void>;
  /** Ask for a sync soon (debounced). Safe to call often. */
  requestSync(): void;
  close(): void;
};

export async function openUserStore(userId: string): Promise<UserStore> {
  const db = await openDbFor(userId);
  const sync = new SyncEngine(db, new SupabaseRemote(supabase));

  let debounce: ReturnType<typeof setTimeout> | undefined;
  const runSync = () => {
    // Failures are reported through sync status; the outbox keeps everything for next time.
    sync.sync().catch(() => {});
  };
  const requestSync = () => {
    clearTimeout(debounce);
    debounce = setTimeout(runSync, WRITE_DEBOUNCE_MS);
  };

  const onVisible = () => {
    if (document.visibilityState === 'visible') runSync();
  };
  const interval = setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) runSync();
  }, SYNC_INTERVAL_MS);
  window.addEventListener('online', runSync);
  document.addEventListener('visibilitychange', onVisible);

  const store: UserStore = {
    userId,
    db,
    sync,
    async save(table, rows) {
      await saveRows({ db, userId }, table, rows);
      requestSync();
    },
    async remove(table, ids) {
      await softDeleteRows({ db, userId }, table, ids);
      requestSync();
    },
    async commit(ops) {
      await commitWrites({ db, userId }, ops);
      requestSync();
    },
    requestSync,
    close() {
      clearTimeout(debounce);
      clearInterval(interval);
      window.removeEventListener('online', runSync);
      window.removeEventListener('online', firstRun);
      document.removeEventListener('visibilitychange', onVisible);
      db.close();
    },
  };

  // First sync, then first-run setup. Offline: setup waits for the first successful sync.
  const firstRun = () =>
    sync
      .sync()
      .then(() => ensureUserBasics(store))
      .catch(() => {
        window.addEventListener('online', firstRun, { once: true });
      });
  void firstRun();

  return store;
}

/** The phone holds one user's data. A different user signing in starts from a clean database. */
async function openDbFor(userId: string): Promise<BearbellDb> {
  const db = new BearbellDb(DB_NAME);
  const owner = await db.meta.get('userId');
  if (owner && owner.value !== userId) {
    await db.delete();
    return openDbFor(userId);
  }
  if (!owner) await db.meta.put({ key: 'userId', value: userId });
  return db;
}

/**
 * Upload what we can, then report how many changes would be lost by signing out. The caller
 * asks before wiping if anything is still pending.
 */
export async function pendingAfterFinalSync(store: UserStore): Promise<number> {
  await store.sync.sync().catch(() => {});
  return store.db.outbox.count();
}

export async function wipeLocalData(store: UserStore): Promise<void> {
  store.close();
  await store.db.delete();
}
