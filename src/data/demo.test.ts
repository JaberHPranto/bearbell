import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureUserBasics } from './bootstrap';
import { BearbellDb } from './db';
import { commitWrites, saveRows } from './sync/local-writes';

vi.mock('./supabase', () => ({ supabase: {} }));
const { DEMO_NOTE, loadDemoHistory, removeDemoHistory } = await import('./demo');

const USER = '018f0000-0000-7000-8000-00000000000a';
const NOW = new Date('2026-12-02T08:00:00Z'); // Wednesday in Dhaka
let n = 0;
let db: BearbellDb;
const store = () =>
  ({
    db,
    userId: USER,
    save: (table: never, rows: never) => saveRows({ db, userId: USER }, table, rows),
    commit: (ops: never) => commitWrites({ db, userId: USER }, ops),
  }) as never;

const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null);

beforeEach(async () => {
  db = new BearbellDb(`demo-${n++}`);
  await ensureUserBasics(store());
});
afterEach(async () => {
  await db.delete();
});

describe('demo history', () => {
  it('logs about eight weeks of the active program, with records, XP and logs', async () => {
    const workouts = await loadDemoHistory(store(), NOW);
    const sessions = live(await db.sessions.toArray());
    expect(sessions).toHaveLength(workouts);
    expect(workouts).toBeGreaterThan(30);
    expect(sessions.every((s) => s.note === DEMO_NOTE && s.trainingDate < '2026-12-02')).toBe(true);
    expect(live(await db.personalRecords.toArray()).length).toBeGreaterThan(0);
    expect(live(await db.xpEvents.toArray()).some((e) => e.source === 'goal_week')).toBe(true);
    expect(live(await db.dailyLogs.toArray())).toHaveLength(workouts);
    expect(live(await db.foodLogs.toArray()).length).toBeGreaterThan(30);
    expect(live(await db.bodyWeights.toArray()).length).toBeGreaterThan(10);
    expect(await db.draft.get('finished')).toBeUndefined();
  });

  it('removes everything it added', async () => {
    await loadDemoHistory(store(), NOW);
    await removeDemoHistory(store());
    for (const table of ['sessions', 'sets', 'dailyLogs', 'foodLogs', 'bodyWeights'] as const) {
      const rows: { deletedAt: string | null }[] = await db[table].toArray();
      expect(live(rows)).toHaveLength(0);
    }
    expect(live(await db.personalRecords.toArray())).toHaveLength(0);
    expect(await db.meta.get('demo:rows')).toBeUndefined();
  });
});
