// Single source of truth for the database. drizzle-kit reads this file to write SQL migrations
// into supabase/migrations; src/data/schemas.ts derives zod schemas from the same tables.
export * from './ai';
export * from './awards';
export * from './body';
export * from './daily';
export * from './exercises';
export * from './programs';
export * from './push';
export * from './recaps';
export * from './records';
export * from './routines';
export * from './sessions';
export * from './settings';
export * from './week';
export * from './xp';
