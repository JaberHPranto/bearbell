import Dexie, { type EntityTable, type Table } from 'dexie';
import type { RowOf, SyncMeta, SyncTableName } from './sync/tables';

/** What the sync internals need to know about any synced row. */
export type StoredRow = SyncMeta & Record<string, unknown>;

export type OutboxEntry = {
  seq?: number;
  table: SyncTableName;
  rowId: string;
  queuedAt: string;
};

/** A progress photo's file kept on this phone until (and after) it has been uploaded. */
export type PhotoBlob = { id: string; blob: Blob };

export type MetaEntry = { key: string; value: unknown };

/** 'active': the workout in progress. 'finished': a safety copy kept until its rows have synced. */
export type DraftRecord = { key: 'active' | 'finished'; value: unknown; savedAt: string };

/**
 * The phone's database. It is what the app reads and writes; Supabase is kept in step by the
 * sync engine through the outbox.
 */
export class BearbellDb extends Dexie {
  settings!: EntityTable<RowOf<'settings'>, 'id'>;
  exercises!: EntityTable<RowOf<'exercises'>, 'id'>;
  exerciseSetups!: EntityTable<RowOf<'exerciseSetups'>, 'id'>;
  programs!: EntityTable<RowOf<'programs'>, 'id'>;
  programWeeks!: EntityTable<RowOf<'programWeeks'>, 'id'>;
  routines!: EntityTable<RowOf<'routines'>, 'id'>;
  routineSlots!: EntityTable<RowOf<'routineSlots'>, 'id'>;
  slotPoolItems!: EntityTable<RowOf<'slotPoolItems'>, 'id'>;
  programDays!: EntityTable<RowOf<'programDays'>, 'id'>;
  weekActions!: EntityTable<RowOf<'weekActions'>, 'id'>;
  sessions!: EntityTable<RowOf<'sessions'>, 'id'>;
  sessionExercises!: EntityTable<RowOf<'sessionExercises'>, 'id'>;
  sets!: EntityTable<RowOf<'sets'>, 'id'>;
  personalRecords!: EntityTable<RowOf<'personalRecords'>, 'id'>;
  dailyLogs!: EntityTable<RowOf<'dailyLogs'>, 'id'>;
  foodLogs!: EntityTable<RowOf<'foodLogs'>, 'id'>;
  bodyWeights!: EntityTable<RowOf<'bodyWeights'>, 'id'>;
  measurements!: EntityTable<RowOf<'measurements'>, 'id'>;
  progressPhotos!: EntityTable<RowOf<'progressPhotos'>, 'id'>;
  xpEvents!: EntityTable<RowOf<'xpEvents'>, 'id'>;
  sessionStats!: EntityTable<RowOf<'sessionStats'>, 'id'>;
  awards!: EntityTable<RowOf<'awards'>, 'id'>;
  weeklyRecaps!: EntityTable<RowOf<'weeklyRecaps'>, 'id'>;
  photoBlobs!: EntityTable<PhotoBlob, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  meta!: EntityTable<MetaEntry, 'key'>;
  draft!: EntityTable<DraftRecord, 'key'>;

  constructor(name = 'bearbell') {
    super(name);
    this.version(1).stores({
      settings: 'id',
      exercises: 'id, name, primaryMuscle',
      routines: 'id, position',
      routineSlots: 'id, routineId',
      slotPoolItems: 'id, slotId, exerciseId',
      sessions: 'id, trainingDate, startedAt',
      sessionExercises: 'id, sessionId, exerciseId',
      sets: 'id, sessionExerciseId',
      outbox: '++seq, table, [table+rowId]',
      meta: 'key',
      draft: 'key',
    });
    // M2: programs, week records, machine setups; routines are looked up by program.
    this.version(2).stores({
      routines: 'id, position, programId',
      programs: 'id, position',
      programWeeks: 'id, weekStart',
      weekActions: 'id, weekStart, routineId',
      exerciseSetups: 'id, exerciseId',
    });
    // M3: personal records.
    this.version(3).stores({ personalRecords: 'id, exerciseId, setId' });
    // M4: daily, food and body logs, looked up by date.
    this.version(4).stores({
      dailyLogs: 'id, date',
      foodLogs: 'id, date',
      bodyWeights: 'id, date',
      measurements: 'id, date, kind',
      progressPhotos: 'id, date',
    });
    // M4: local copies of progress photo files (not synced; Storage holds the real ones).
    this.version(5).stores({ photoBlobs: 'id' });
    // M5: the XP ledger, looked up by what earned it.
    this.version(6).stores({ xpEvents: 'id, source, refId' });
    // M5: lifetime workout totals and earned awards.
    this.version(7).stores({ sessionStats: 'id, sessionId', awards: 'id, code' });
    // M6: the weekly recap, one per week.
    this.version(8).stores({ weeklyRecaps: 'id, weekStart' });
    // M6.5: routines leave programs; a program's week is its program days; skips are by day.
    // The server migration rewrote the week and the skips (and bumped them, so they come back
    // on the next pull); here the old local shapes are cleared so nothing old is pushed.
    this.version(9)
      .stores({
        routines: 'id, position',
        programDays: 'id, programId, routineId',
        weekActions: 'id, weekStart',
      })
      .upgrade(async (tx) => {
        await tx
          .table('routines')
          .toCollection()
          .modify((r: Record<string, unknown>) => {
            delete r.programId;
            delete r.weekday;
            r.isAddon ??= false;
          });
        await tx.table('weekActions').clear();
        await tx.table('outbox').where('table').equals('weekActions').delete();
      });
  }

  /** Typed by the shared sync columns only; used by the sync internals that handle any table. */
  syncTable(name: SyncTableName): Table<StoredRow, string> {
    return this.table(name);
  }
}
