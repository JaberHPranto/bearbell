import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  time,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { ownerPolicies, syncColumns } from './columns';

export const themeEnum = pgEnum('theme', ['system', 'light', 'dark']);

/** Plates Pranto owns, in kg, per side. Drives the plate calculator and weight rounding. */
export const DEFAULT_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export const settings = pgTable(
  'settings',
  {
    ...syncColumns,
    theme: themeEnum('theme').notNull().default('system'),
    restDefaultSeconds: integer('rest_default_seconds').notNull().default(120),
    reminderTime: time('reminder_time').notNull().default('18:30'),
    barKg: integer('bar_kg').notNull().default(20),
    platesKg: jsonb('plates_kg')
      .$type<number[]>()
      .notNull()
      .default(sql.raw(`'${JSON.stringify(DEFAULT_PLATES_KG)}'::jsonb`)),
  },
  (t) => [
    uniqueIndex('settings_one_per_user').on(t.userId),
    index('settings_pull_cursor').on(t.userId, t.updatedAt, t.id),
    check('settings_rest_range', sql`${t.restDefaultSeconds} between 15 and 900`),
    ...ownerPolicies(),
  ],
);
