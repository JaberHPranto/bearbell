import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  time,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { AiFeature } from '../../shared/ai/guard.ts';
import { ownerPolicies, syncColumns } from './columns';

export const themeEnum = pgEnum('theme', ['system', 'light', 'dark']);

/** Plates Pranto owns, in kg, per side. Drives the plate calculator and weight rounding. */
export const DEFAULT_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

/** Starting lists for the food check-in; both are editable in settings. */
export const DEFAULT_SLIP_TAGS = [
  'Soft drink',
  'Sweets',
  'Fried',
  'Fast food',
  'Late-night snack',
] as const;
export const DEFAULT_WIN_TAGS = ['Home food', 'Veggies', 'Fruit', 'Enough water'] as const;

export const settings = pgTable(
  'settings',
  {
    ...syncColumns,
    theme: themeEnum('theme').notNull().default('system'),
    restDefaultSeconds: integer('rest_default_seconds').notNull().default(120),
    reminderTime: time('reminder_time').notNull().default('18:30'),
    /** The bar or machine the plate calculator starts from; decimals for 7.5 or 17.5 kg machines. */
    barKg: numeric('bar_kg', { precision: 5, scale: 2, mode: 'number' }).notNull().default(20),
    platesKg: jsonb('plates_kg')
      .$type<number[]>()
      .notNull()
      .default(sql.raw(`'${JSON.stringify(DEFAULT_PLATES_KG)}'::jsonb`)),
    /** Which reminders to send (they only go out once notifications are switched on). */
    remindTraining: boolean('remind_training').notNull().default(true),
    remindStreak: boolean('remind_streak').notNull().default(true),
    remindFood: boolean('remind_food').notNull().default(true),
    /** AI switches per feature; a feature that isn't listed is on. */
    aiFeatures: jsonb('ai_features')
      .$type<Partial<Record<AiFeature, boolean>>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    /** Monthly AI spend limit in US dollars. AI switches itself off for the month when it's reached. */
    aiBudgetUsd: numeric('ai_budget_usd', { precision: 6, scale: 2, mode: 'number' })
      .notNull()
      .default(5),
    foodCheckinTime: time('food_checkin_time').notNull().default('08:00'),
    /** Weekends open the food check-in with "planned treat" preselected. */
    weekendFoodDefault: boolean('weekend_food_default').notNull().default(true),
    /** Clean or mostly-clean days wanted each week. */
    cleanGoal: smallint('clean_goal').notNull().default(5),
    slipTags: jsonb('slip_tags')
      .$type<string[]>()
      .notNull()
      .default(sql.raw(`'${JSON.stringify(DEFAULT_SLIP_TAGS)}'::jsonb`)),
    winTags: jsonb('win_tags')
      .$type<string[]>()
      .notNull()
      .default(sql.raw(`'${JSON.stringify(DEFAULT_WIN_TAGS)}'::jsonb`)),
  },
  (t) => [
    uniqueIndex('settings_one_per_user').on(t.userId),
    index('settings_pull_cursor').on(t.userId, t.updatedAt, t.id),
    check('settings_rest_range', sql`${t.restDefaultSeconds} between 15 and 900`),
    check('settings_clean_goal_range', sql`${t.cleanGoal} between 1 and 7`),
    check('settings_ai_budget_range', sql`${t.aiBudgetUsd} between 0 and 100`),
    ...ownerPolicies(),
  ],
);
