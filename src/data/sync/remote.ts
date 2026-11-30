import type { SupabaseClient } from '@supabase/supabase-js';
import { remoteName, type SyncTableName, toRemoteRow } from './tables';

/** Position in a table's change feed: the last row seen, ordered by (updated_at, id). */
export type Cursor = { updatedAt: string; id: string };

/** What the sync engine needs from the server. Tests use an in-memory implementation. */
export interface Remote {
  upsert(table: SyncTableName, rows: object[]): Promise<void>;
  /** Rows changed after `cursor`, oldest first, at most `limit`. Raw Postgres column names. */
  changesSince(
    table: SyncTableName,
    cursor: Cursor | null,
    limit: number,
  ): Promise<Record<string, unknown>[]>;
}

export class SupabaseRemote implements Remote {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async upsert(table: SyncTableName, rows: object[]): Promise<void> {
    const payload = rows.map((row) => {
      const remote = toRemoteRow(table, row);
      // The server owns updated_at (set by private.sync_touch); never send ours.
      delete remote.updated_at;
      return remote;
    });
    const { error } = await this.client
      .from(remoteName(table))
      .upsert(payload, { onConflict: 'id' });
    if (error) throw new SyncRemoteError(table, error.message, error.code);
  }

  async changesSince(
    table: SyncTableName,
    cursor: Cursor | null,
    limit: number,
  ): Promise<Record<string, unknown>[]> {
    let query = this.client
      .from(remoteName(table))
      .select('*')
      .order('updated_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(limit);

    if (cursor) {
      // Keyset pagination: rows sharing one timestamp can't be skipped at a page boundary.
      const ts = `"${cursor.updatedAt}"`;
      query = query.or(`updated_at.gt.${ts},and(updated_at.eq.${ts},id.gt.${cursor.id})`);
    }

    const { data, error } = await query;
    if (error) throw new SyncRemoteError(table, error.message, error.code);
    return data;
  }
}

export class SyncRemoteError extends Error {
  readonly table: SyncTableName;
  readonly code: string | undefined;

  constructor(table: SyncTableName, message: string, code?: string) {
    super(`${table}: ${message}`);
    this.name = 'SyncRemoteError';
    this.table = table;
    this.code = code;
  }
}
