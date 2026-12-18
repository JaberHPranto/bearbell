import {
  awards,
  bodyWeights,
  dailyLogs,
  exerciseSetups,
  exercises,
  foodLogs,
  measurements,
  personalRecords,
  programDays,
  programs,
  programWeeks,
  progressPhotos,
  routineSlots,
  routines,
  sessionExercises,
  sessionStats,
  sessions,
  sets,
  settings,
  slotPoolItems,
  weekActions,
  weeklyRecaps,
  xpEvents,
} from '@db/schema';
import { getTableColumns, getTableName, type Table } from 'drizzle-orm';
import { createSelectSchema } from 'drizzle-zod';
import type { z } from 'zod';

/**
 * Every synced table, in parent-first order. Push walks this order so foreign keys always
 * point at rows the server already has; pull uses it so children never arrive before parents.
 */
const definitions = {
  settings,
  exercises,
  exerciseSetups,
  programs,
  programWeeks,
  routines,
  routineSlots,
  slotPoolItems,
  programDays,
  weekActions,
  sessions,
  sessionExercises,
  sets,
  personalRecords,
  dailyLogs,
  foodLogs,
  bodyWeights,
  measurements,
  progressPhotos,
  xpEvents,
  sessionStats,
  awards,
  weeklyRecaps,
} as const;

export type SyncTableName = keyof typeof definitions;
export const SYNC_TABLES = Object.keys(definitions) as SyncTableName[];

const rowSchemas = {
  settings: createSelectSchema(settings),
  exercises: createSelectSchema(exercises),
  exerciseSetups: createSelectSchema(exerciseSetups),
  programs: createSelectSchema(programs),
  programWeeks: createSelectSchema(programWeeks),
  routines: createSelectSchema(routines),
  routineSlots: createSelectSchema(routineSlots),
  slotPoolItems: createSelectSchema(slotPoolItems),
  programDays: createSelectSchema(programDays),
  weekActions: createSelectSchema(weekActions),
  sessions: createSelectSchema(sessions),
  sessionExercises: createSelectSchema(sessionExercises),
  sets: createSelectSchema(sets),
  personalRecords: createSelectSchema(personalRecords),
  dailyLogs: createSelectSchema(dailyLogs),
  foodLogs: createSelectSchema(foodLogs),
  bodyWeights: createSelectSchema(bodyWeights),
  measurements: createSelectSchema(measurements),
  progressPhotos: createSelectSchema(progressPhotos),
  xpEvents: createSelectSchema(xpEvents),
  sessionStats: createSelectSchema(sessionStats),
  awards: createSelectSchema(awards),
  weeklyRecaps: createSelectSchema(weeklyRecaps),
} satisfies Record<SyncTableName, z.ZodType>;

export type RowOf<T extends SyncTableName> = z.infer<(typeof rowSchemas)[T]>;
export type AnyRow = RowOf<SyncTableName>;

/** Columns every synced row has (see db/schema/columns.ts). */
export type SyncMeta = {
  id: string;
  userId: string;
  createdAt: string;
  clientUpdatedAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

type ColumnMap = { toRemote: Map<string, string>; toLocal: Map<string, string> };

function columnMap(table: Table): ColumnMap {
  const toRemote = new Map<string, string>();
  const toLocal = new Map<string, string>();
  for (const [prop, column] of Object.entries(getTableColumns(table))) {
    toRemote.set(prop, column.name);
    toLocal.set(column.name, prop);
  }
  return { toRemote, toLocal };
}

const maps = Object.fromEntries(
  SYNC_TABLES.map((name) => [name, columnMap(definitions[name])]),
) as Record<SyncTableName, ColumnMap>;

/** Remote (Postgres) table name, e.g. `sessionExercises` → `session_exercises`. */
export const remoteName = (table: SyncTableName): string => getTableName(definitions[table]);

/** Local row → Postgres column names. Unknown keys are dropped, never sent. */
export function toRemoteRow(table: SyncTableName, row: object): Record<string, unknown> {
  const { toRemote } = maps[table];
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const column = toRemote.get(key);
    if (column) out[column] = value;
  }
  return out;
}

/**
 * Postgres row → validated local row. Returns null (and the issue) for rows that don't match
 * the schema, so one bad row can't stop a pull.
 */
export function toLocalRow<T extends SyncTableName>(
  table: T,
  remote: Record<string, unknown>,
): { row: RowOf<T> } | { error: string } {
  const { toLocal } = maps[table];
  const candidate: Record<string, unknown> = {};
  for (const [column, value] of Object.entries(remote)) {
    const prop = toLocal.get(column);
    if (!prop) continue;
    // PostgREST may send numeric columns as strings; the schema wants numbers.
    candidate[prop] = typeof value === 'string' && NUMERIC_PROPS.has(prop) ? Number(value) : value;
  }
  const parsed = rowSchemas[table].safeParse(candidate);
  return parsed.success
    ? { row: parsed.data as RowOf<T> }
    : { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
}

const NUMERIC_PROPS = new Set([
  'weightKg',
  'value',
  'kg',
  'cm',
  'volumeKg',
  'barKg',
  'aiBudgetUsd',
]);
