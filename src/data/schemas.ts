import { exercises, settings } from '@db/schema';
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod';
import { z } from 'zod';

/*
 * zod schemas derived from the Drizzle tables: the database schema is the single source of
 * truth, and app types come from z.infer. Refinements here only tighten what the table allows.
 */

export const exerciseRow = createSelectSchema(exercises);
export const exerciseInsert = createInsertSchema(exercises, {
  name: z.string().trim().min(1).max(80),
});
export const exerciseUpdate = createUpdateSchema(exercises);

export type ExerciseRow = z.infer<typeof exerciseRow>;
export type ExerciseInsert = z.infer<typeof exerciseInsert>;

export const settingsRow = createSelectSchema(settings);
export const settingsUpdate = createUpdateSchema(settings, {
  restDefaultSeconds: z.int().min(15).max(900).optional(),
});

export type SettingsRow = z.infer<typeof settingsRow>;
