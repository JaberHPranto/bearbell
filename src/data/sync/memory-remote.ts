import type { Cursor, Remote } from './remote';
import { remoteName, type SyncTableName, toRemoteRow } from './tables';

type Row = Record<string, unknown> & { id: string; updated_at: string; client_updated_at: string };

/**
 * In-memory stand-in for Supabase, used by tests. It mirrors the server rules that matter
 * for sync: private.sync_touch's last-write-wins and server-owned updated_at.
 */
export class MemoryRemote implements Remote {
  readonly tables = new Map<string, Map<string, Row>>();
  readonly upsertLog: SyncTableName[] = [];
  /** Set to make the next calls fail, simulating no connection. */
  offline = false;
  /** Called during an upsert, before it completes (to simulate edits mid-push). */
  onUpsert?: (table: SyncTableName) => Promise<void> | void;
  private tick = 0;
  private readonly serverTime: () => string;

  constructor(serverTime: () => string = () => new Date().toISOString()) {
    this.serverTime = serverTime;
  }

  private table(name: string): Map<string, Row> {
    let t = this.tables.get(name);
    if (!t) {
      t = new Map();
      this.tables.set(name, t);
    }
    return t;
  }

  /** Server timestamps are strictly increasing, like now() across transactions. */
  nextUpdatedAt(): string {
    const base = Date.parse(this.serverTime()) + this.tick++;
    return new Date(base).toISOString();
  }

  async upsert(table: SyncTableName, rows: object[]): Promise<void> {
    if (this.offline) throw new Error('offline');
    await this.onUpsert?.(table);
    this.upsertLog.push(table);
    const target = this.table(remoteName(table));
    const updatedAt = this.nextUpdatedAt();
    for (const local of rows) {
      const incoming = toRemoteRow(table, local) as Row;
      const existing = target.get(incoming.id);
      if (existing && incoming.client_updated_at < existing.client_updated_at) continue;
      target.set(incoming.id, {
        ...incoming,
        user_id: existing?.user_id ?? incoming.user_id,
        created_at: existing?.created_at ?? incoming.created_at,
        updated_at: updatedAt,
      });
    }
  }

  /** Writes a row as if it came from another device. */
  putFromElsewhere(table: SyncTableName, row: Record<string, unknown>, updatedAt?: string): void {
    const remote = toRemoteRow(table, row) as Row;
    this.table(remoteName(table)).set(remote.id, {
      ...remote,
      updated_at: updatedAt ?? this.nextUpdatedAt(),
    });
  }

  async changesSince(
    table: SyncTableName,
    cursor: Cursor | null,
    limit: number,
  ): Promise<Record<string, unknown>[]> {
    if (this.offline) throw new Error('offline');
    return [...this.table(remoteName(table)).values()]
      .filter(
        (r) =>
          !cursor ||
          r.updated_at > cursor.updatedAt ||
          (r.updated_at === cursor.updatedAt && r.id > cursor.id),
      )
      .sort((a, b) =>
        a.updated_at === b.updated_at
          ? a.id.localeCompare(b.id)
          : a.updated_at.localeCompare(b.updated_at),
      )
      .slice(0, limit)
      .map((r) => ({ ...r }));
  }
}
